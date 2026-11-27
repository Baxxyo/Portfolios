"use client";

import { useLocale, useTranslations } from "next-intl";
import { Controller, get, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import type { ExperienceTypeField, Media } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { FieldError } from "./fields";

/**
 * Generic renderer for one admin-defined field. Works for any type created in the CMS without code changes:
 * the input is chosen from the field's `kind`, and values are stored under `customData.<key>`.
 */
export function CustomFieldInput<T extends FieldValues>({
  form,
  field,
  media,
}: {
  form: UseFormReturn<T>;
  field: ExperienceTypeField;
  media: Media[];
}) {
  const locale = useLocale() as Locale;
  const tc = useTranslations("admin.common");
  const tm = useTranslations("admin.media");
  const name = `customData.${field.key}`;
  const id = `cf-${field.key}`;
  const label = pickWithFallback(field.label, locale);
  const help = pickWithFallback(field.help, locale);
  const error = (path: string) => (get(form.formState.errors, path) as { message?: string } | undefined)?.message;
  const reg = (path: string, opts?: Parameters<typeof form.register>[1]) => form.register(path as Path<T>, opts);
  const heading = (
    <span className="admin-label">
      {label} {field.required && <span className="text-[10px] font-normal uppercase tracking-wide text-mist">· {tc("required")}</span>}
    </span>
  );

  let control: React.ReactNode;
  switch (field.kind) {
    case "text":
    case "textarea": {
      const Tag = field.kind === "textarea" ? "textarea" : "input";
      control = field.localized ? (
        <div className="grid gap-3 md:grid-cols-2">
          {(["en", "ar"] as const).map((l) => (
            <div key={l}>
              <label htmlFor={`${id}-${l}`} className="mb-1 block text-[11px] uppercase text-mist">
                {l}
              </label>
              <Tag id={`${id}-${l}`} dir={l === "ar" ? "rtl" : "ltr"} lang={l} className="admin-input" rows={4} aria-invalid={Boolean(error(`${name}.${l}`))} {...reg(`${name}.${l}`)} />
              <FieldError message={error(`${name}.${l}`)} />
            </div>
          ))}
        </div>
      ) : (
        <Tag id={id} className="admin-input" rows={4} aria-invalid={Boolean(error(name))} {...reg(name)} />
      );
      break;
    }
    case "number":
      control = (
        <input
          id={id}
          type="number"
          step="any"
          min={field.validation.min ?? undefined}
          max={field.validation.max ?? undefined}
          className="admin-input"
          aria-invalid={Boolean(error(name))}
          {...reg(name, { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })}
        />
      );
      break;
    case "date":
      control = <input id={id} type="date" className="admin-input" aria-invalid={Boolean(error(name))} {...reg(name)} />;
      break;
    case "url":
      control = <input id={id} type="url" dir="ltr" placeholder="https://" className="admin-input" aria-invalid={Boolean(error(name))} {...reg(name)} />;
      break;
    case "boolean":
      control = (
        <label className="inline-flex items-center gap-2 text-sm">
          <input id={id} type="checkbox" className="h-4 w-4 accent-violet" {...reg(name)} />
          {label}
        </label>
      );
      break;
    case "select":
      control = (
        <select id={id} className="admin-input" aria-invalid={Boolean(error(name))} {...reg(name)}>
          <option value="">—</option>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {pickWithFallback(o.label, locale) || o.value}
            </option>
          ))}
        </select>
      );
      break;
    case "multiselect":
      control = (
        <Controller
          control={form.control}
          name={name as Path<T>}
          render={({ field: f }) => {
            const value: string[] = Array.isArray(f.value) ? f.value : [];
            return (
              <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
                {field.options.map((o) => {
                  const checked = value.includes(o.value);
                  return (
                    <label key={o.value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${checked ? "border-violet bg-violet/15 text-white" : "border-line-strong text-silver/80"}`}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => f.onChange(checked ? value.filter((v) => v !== o.value) : [...value, o.value])}
                      />
                      {pickWithFallback(o.label, locale) || o.value}
                    </label>
                  );
                })}
              </div>
            );
          }}
        />
      );
      break;
    case "file":
      control = (
        <select id={id} className="admin-input" aria-invalid={Boolean(error(name))} {...reg(name)}>
          <option value="">—</option>
          {media.map((m) => (
            <option key={m.id} value={m.id}>
              {pickWithFallback(m.title, locale) || m.path.split("/").pop()} ({m.kind.toUpperCase()}
              {m.isPublic ? "" : `, ${tm("private")}`})
            </option>
          ))}
        </select>
      );
      break;
  }

  return (
    <div>
      {field.kind === "boolean" ? null : field.kind === "multiselect" ? (
        <span id={`${id}-label`}>{heading}</span>
      ) : (
        <label htmlFor={field.localized ? `${id}-en` : id}>{heading}</label>
      )}
      {control}
      {help && <p className="admin-help">{help}</p>}
      {!field.localized && <FieldError message={error(name)} />}
    </div>
  );
}
