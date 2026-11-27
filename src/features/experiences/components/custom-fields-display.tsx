import { useTranslations } from "next-intl";
import type { CustomData, ExperienceTypeField, Localized, Media } from "@/lib/domain/types";
import { pick } from "@/lib/domain/types";
import { isEmptyCustomValue } from "@/lib/custom-fields/values";
import { formatDate } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import { ExternalLink, FileText } from "lucide-react";

/** Generic renderer for arbitrary admin-defined fields. Empty values and non-public fields are skipped. */
export function CustomFieldsDisplay({
  fields,
  data,
  media,
  locale,
}: {
  fields: ExperienceTypeField[];
  data: CustomData;
  media: Media[];
  locale: Locale;
}) {
  const t = useTranslations("experience");
  const rows = fields
    .filter((f) => f.showPublicly && !isEmptyCustomValue(data[f.key]))
    .map((f) => ({ field: f, value: render(f, data[f.key]) }))
    .filter((r) => r.value !== null);
  if (!rows.length) return null;

  function render(field: ExperienceTypeField, value: CustomData[string]) {
    switch (field.kind) {
      case "text":
      case "textarea": {
        const text = field.localized ? pick(value as Localized, locale) : String(value ?? "");
        if (!text) return null;
        return <span className={field.kind === "textarea" ? "whitespace-pre-line" : undefined}>{text}</span>;
      }
      case "number":
        return <span>{new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en").format(Number(value))}</span>;
      case "date":
        return <span>{formatDate(String(value), locale)}</span>;
      case "url":
        return (
          <a href={String(value)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan hover:underline">
            {String(value).replace(/^https?:\/\//, "").replace(/\/$/, "")}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">({t("openDocument")})</span>
          </a>
        );
      case "boolean":
        return <span>{value ? t("yes") : t("no")}</span>;
      case "select": {
        const opt = field.options.find((o) => o.value === value);
        return <span>{opt ? pick(opt.label, locale) || opt.value : String(value)}</span>;
      }
      case "multiselect": {
        const values = (value as string[]) ?? [];
        return (
          <span className="flex flex-wrap gap-1.5">
            {values.map((v) => {
              const opt = field.options.find((o) => o.value === v);
              return (
                <span key={v} className="rounded-full border border-line-strong px-2 py-0.5 text-xs">
                  {opt ? pick(opt.label, locale) || v : v}
                </span>
              );
            })}
          </span>
        );
      }
      case "file": {
        const file = media.find((m) => m.id === value);
        if (!file?.url) return null;
        return (
          <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-cyan hover:underline">
            <FileText className="h-4 w-4" aria-hidden />
            {pick(file.title, locale) || t("openDocument")}
          </a>
        );
      }
    }
  }

  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {rows.map(({ field, value }) => (
        <div key={field.id} className="min-w-0">
          <dt className="text-xs uppercase tracking-wider text-mist">{pick(field.label, locale)}</dt>
          <dd className="mt-1 break-words text-sm text-silver">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
