"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { get, useWatch, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { cn } from "@/lib/cn";

/** Translates a validation key (e.g. "requiredAr") produced by the shared Zod schemas. */
export function useErrorText() {
  const t = useTranslations("validation");
  return (key: string | undefined) => {
    if (!key) return undefined;
    return t.has(key) ? t(key) : key;
  };
}

export function FieldError({ message, id }: { message?: string; id?: string }) {
  const text = useErrorText()(message);
  if (!text) return null;
  return (
    <p id={id} className="admin-error" role="alert">
      {text}
    </p>
  );
}

function errorAt<T extends FieldValues>(form: UseFormReturn<T>, name: string): string | undefined {
  const e = get(form.formState.errors, name) as { message?: string } | undefined;
  return e?.message;
}

export function Field<T extends FieldValues>({
  form,
  name,
  label,
  help,
  type = "text",
  required,
  dir,
  placeholder,
  className,
  inputProps,
}: {
  form: UseFormReturn<T>;
  name: Path<T>;
  label: string;
  help?: string;
  type?: string;
  required?: boolean;
  dir?: "ltr" | "rtl";
  placeholder?: string;
  className?: string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  const id = `f-${name.replace(/\./g, "-")}`;
  const error = errorAt(form, name);
  return (
    <div className={className}>
      <label htmlFor={id} className="admin-label">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <input
        id={id}
        type={type}
        dir={dir}
        placeholder={placeholder}
        className="admin-input"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : help ? `${id}-help` : undefined}
        {...form.register(name, type === "number" ? { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) } : undefined)}
        {...inputProps}
      />
      {help && !error && (
        <p id={`${id}-help`} className="admin-help">
          {help}
        </p>
      )}
      <FieldError message={error} id={`${id}-err`} />
    </div>
  );
}

/** English + Arabic inputs side by side. Shows a "missing" badge when one language is empty. */
export function LocalizedField<T extends FieldValues>({
  form,
  name,
  label,
  help,
  multiline = false,
  rows = 4,
  requiredForPublish = false,
  required = false,
}: {
  form: UseFormReturn<T>;
  name: Path<T>;
  label: string;
  help?: string;
  multiline?: boolean;
  rows?: number;
  requiredForPublish?: boolean;
  required?: boolean;
}) {
  const t = useTranslations("admin.common");
  const values = useWatch({ control: form.control, name }) as { en?: string; ar?: string } | undefined;
  const base = `f-${name.replace(/\./g, "-")}`;
  const langs = [
    { key: "en", label: t("english"), dir: "ltr" as const },
    { key: "ar", label: t("arabic"), dir: "rtl" as const },
  ];
  const groupError = errorAt(form, name);
  return (
    <fieldset className="space-y-2">
      <legend className="admin-label flex flex-wrap items-center gap-2">
        {label}
        {required && <span className="text-danger">*</span>}
        {requiredForPublish && <span className="text-[10px] font-normal uppercase tracking-wide text-mist">· {t("required")}</span>}
      </legend>
      <div className="grid gap-3 md:grid-cols-2">
        {langs.map((l) => {
          const path = `${name}.${l.key}` as Path<T>;
          const error = errorAt(form, path);
          const empty = !(values?.[l.key as "en" | "ar"] ?? "").trim();
          const id = `${base}-${l.key}`;
          const otherFilled = Boolean((values?.[l.key === "en" ? "ar" : "en"] ?? "").trim());
          const props = {
            id,
            dir: l.dir,
            lang: l.key,
            className: "admin-input",
            "aria-invalid": Boolean(error),
            "aria-describedby": error ? `${id}-err` : undefined,
            ...form.register(path),
          };
          return (
            <div key={l.key}>
              <label htmlFor={id} className="mb-1 flex items-center justify-between text-[11px] text-mist">
                <span>{l.label}</span>
                {empty && (requiredForPublish || otherFilled) && (
                  <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-warning">{t("missingTranslation")}</span>
                )}
              </label>
              {multiline ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />}
              <FieldError message={error} id={`${id}-err`} />
            </div>
          );
        })}
      </div>
      {help && <p className="admin-help">{help}</p>}
      {groupError && <FieldError message={groupError} />}
    </fieldset>
  );
}

export function Toggle<T extends FieldValues>({ form, name, label, help }: { form: UseFormReturn<T>; name: Path<T>; label: string; help?: string }) {
  const id = `f-${name.replace(/\./g, "-")}`;
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" className="peer sr-only" {...form.register(name)} />
      <label
        htmlFor={id}
        className="relative mt-0.5 h-5 w-9 shrink-0 cursor-pointer rounded-full bg-white/15 transition peer-checked:bg-violet peer-focus-visible:ring-2 peer-focus-visible:ring-cyan after:absolute after:start-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4"
      >
        <span className="sr-only">{label}</span>
      </label>
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm text-silver">{label}</span>
        {help && <span className="admin-help block">{help}</span>}
      </label>
    </div>
  );
}

export function Select<T extends FieldValues>({
  form,
  name,
  label,
  children,
  help,
  required,
  onChangeExtra,
}: {
  form: UseFormReturn<T>;
  name: Path<T>;
  label: string;
  children: ReactNode;
  help?: string;
  required?: boolean;
  onChangeExtra?: (value: string) => void;
}) {
  const id = `f-${name.replace(/\./g, "-")}`;
  const error = errorAt(form, name);
  const reg = form.register(name);
  return (
    <div>
      <label htmlFor={id} className="admin-label">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <select
        id={id}
        className="admin-input"
        aria-invalid={Boolean(error)}
        {...reg}
        onChange={(e) => {
          void reg.onChange(e);
          onChangeExtra?.(e.target.value);
        }}
      >
        {children}
      </select>
      {help && !error && <p className="admin-help">{help}</p>}
      <FieldError message={error} />
    </div>
  );
}

export function Section({ id, title, description, children, className }: { id?: string; title: string; description?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("admin-card scroll-mt-24 space-y-5 p-5 sm:p-6", className)} aria-labelledby={id ? `${id}-title` : undefined}>
      <header>
        <h2 id={id ? `${id}-title` : undefined} className="text-base font-semibold text-white">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-mist">{description}</p>}
      </header>
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mist">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
