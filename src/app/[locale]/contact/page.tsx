import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink, Mail } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { pick } from "@/lib/domain/types";
import { localizedMetadata } from "@/lib/seo/metadata";
import { EmptyState, PageShell } from "@/features/public/components/page-shell";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tp = await getTranslations({ locale, namespace: "pages" });
  return localizedMetadata({ locale, path: "/contact", title: t("contactTitle"), description: tp("contactIntroFallback") });
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");
  const { settings } = await getPublicBundle();
  const hasAny = settings.contactEmail || settings.socialLinks.length > 0;
  return (
    <PageShell eyebrow={tn("contact")} title={tn("contact")} intro={pick(settings.contactIntro, locale) || t("contactIntroFallback")}>
      {!hasAny ? (
        <EmptyState title={t("contactNotConfigured")} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {settings.contactEmail && (
            <a href={`mailto:${settings.contactEmail}`} className="panel group flex items-center gap-4 p-6 transition hover:border-cyan/40">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan/10 text-cyan">
                <Mail className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block text-xs text-mist">{t("email")}</span>
                <span className="block font-display text-lg text-white" dir="ltr">
                  {settings.contactEmail}
                </span>
              </span>
            </a>
          )}
          {settings.socialLinks.length > 0 && (
            <div className="panel p-6">
              <p className="eyebrow mb-4">{t("elsewhere")}</p>
              <ul className="space-y-3">
                {settings.socialLinks.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer me" className="inline-flex items-center gap-2 text-silver hover:text-white">
                      {s.label}
                      <ExternalLink className="h-3.5 w-3.5 text-mist" aria-hidden />
                      <span className="sr-only">({tc("openExternal")})</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
