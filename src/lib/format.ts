import type { Locale } from "@/i18n/routing";

const intlLocale = (locale: Locale) => (locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB");

export function formatMonthYear(date: string | null | undefined, locale: Locale): string {
  if (!date) return "";
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), { month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export function formatDate(date: string | null | undefined, locale: Locale): string {
  if (!date) return "";
  const d = new Date(date.length === 10 ? `${date}T00:00:00Z` : date);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

/** "Sep 2024 – Present", "Mar 2023", or "" when no dates were entered (never invented). */
export function formatRange(start: string | null, end: string | null, isCurrent: boolean, locale: Locale, presentLabel: string): string {
  const s = formatMonthYear(start, locale);
  const e = isCurrent ? presentLabel : formatMonthYear(end, locale);
  if (s && e && s !== e) return `${s} – ${e}`;
  return s || e || "";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
