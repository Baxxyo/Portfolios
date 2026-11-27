import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FileText } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { getSiteUrl } from "@/lib/env";
import { jsonLd, localizedMetadata } from "@/lib/seo/metadata";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState, PageShell } from "@/features/public/components/page-shell";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tp = await getTranslations({ locale, namespace: "pages" });
  return localizedMetadata({ locale, path: "/about", title: t("aboutTitle"), description: tp("aboutIntro"), type: "profile" });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const tn = await getTranslations("nav");
  const tw = await getTranslations("world");
  const { settings, resume, skills } = await getPublicBundle();
  const name = pickWithFallback(settings.ownerName, locale) || "BADRYAH";
  const bio = pick(settings.bio, locale);
  const headline = pick(settings.headline, locale);
  return (
    <PageShell eyebrow={tn("about")} title={name} intro={headline || t("aboutIntro")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "Person",
          name,
          url: `${getSiteUrl()}/${locale}`,
          ...(headline ? { description: headline } : {}),
          ...(settings.socialLinks.length ? { sameAs: settings.socialLinks.map((s) => s.url) } : {}),
          ...(skills.length ? { knowsAbout: skills.map((s) => pick(s.name, locale)) } : {}),
        })}
      />
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        {bio ? (
          <div className="whitespace-pre-line text-lg leading-relaxed text-silver/85">{bio}</div>
        ) : (
          <EmptyState title={t("aboutNotConfigured")} />
        )}
        <aside className="panel h-fit space-y-4 p-6">
          <Link href="/journey" className={buttonClasses("glow", "md", "w-full")}>
            {tw("startJourney")}
          </Link>
          <Link href="/experiences" className={buttonClasses("secondary", "md", "w-full")}>
            {tn("experiences")}
          </Link>
          {resume?.url && (
            <a href={resume.url} target="_blank" rel="noopener noreferrer" className={buttonClasses("ghost", "md", "w-full")}>
              <FileText className="h-4 w-4" aria-hidden />
              {t("resume")}
            </a>
          )}
        </aside>
      </div>
    </PageShell>
  );
}
