import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { dirFor, routing, type Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { pickWithFallback } from "@/lib/domain/types";
import { getSiteUrl } from "@/lib/env";
import { SiteHeader } from "@/features/public/components/site-header";
import { SiteFooter } from "@/features/public/components/site-footer";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#080B16",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  const { settings } = await getPublicBundle();
  const description = pickWithFallback(settings.seoDescription, locale) || t("defaultDescription");
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: t("siteName"), template: `%s · BADRYAH` },
    description,
    applicationName: "BADRYAH",
  };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "nav" });
  const { settings } = await getPublicBundle();
  const brand = pickWithFallback(settings.ownerName, locale as Locale) || "BADRYAH";

  return (
    <html lang={locale} dir={dirFor(locale as Locale)} className="scroll-smooth">
      <body className="min-h-dvh bg-midnight text-silver">
        <a
          href="#main"
          className="sr-only z-[100] rounded-lg bg-violet px-4 py-2 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {t("skipToContent")}
        </a>
        <NextIntlClientProvider>
          <SiteHeader brand={brand} />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <SiteFooter settings={settings} locale={locale as Locale} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
