import type { Metadata } from "next";
import { getSiteUrl } from "@/lib/env";
import { locales, type Locale } from "@/i18n/routing";

/** Canonical + hreflang alternates + Open Graph for a localized path such as "/experiences". */
export function localizedMetadata({
  locale,
  path,
  title,
  description,
  image,
  type = "website",
  noIndex = false,
}: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  image?: string | null;
  type?: "website" | "article" | "profile";
  noIndex?: boolean;
}): Metadata {
  const base = getSiteUrl();
  const clean = path === "/" ? "" : path;
  const languages = Object.fromEntries(locales.map((l) => [l, `${base}/${l}${clean}`]));
  return {
    title,
    description,
    alternates: { canonical: `${base}/${locale}${clean}`, languages: { ...languages, "x-default": `${base}/en${clean}` } },
    openGraph: {
      type,
      title,
      description,
      url: `${base}/${locale}${clean}`,
      locale: locale === "ar" ? "ar_SA" : "en_US",
      alternateLocale: locale === "ar" ? ["en_US"] : ["ar_SA"],
      siteName: "BADRYAH",
      ...(image ? { images: [{ url: image }] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
    robots: noIndex ? { index: false, follow: false } : undefined,
  };
}

export function jsonLd(data: Record<string, unknown>) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
