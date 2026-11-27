import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Brain, Code2, Database, Lightbulb, Shield, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { hasCoordinates } from "@/lib/data/views";
import { getSiteUrl } from "@/lib/env";
import { jsonLd, localizedMetadata } from "@/lib/seo/metadata";
import { buttonClasses } from "@/components/ui/button";
import { HeroGlobe } from "@/features/world/hero-globe";
import { ExperienceCard } from "@/features/experiences/components/experience-card";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const { settings } = await getPublicBundle();
  return localizedMetadata({
    locale,
    path: "/",
    title: t("siteName"),
    description: pick(settings.seoDescription, locale) || t("defaultDescription"),
    type: "profile",
  });
}

const AREAS = [
  { key: "ai", icon: Brain },
  { key: "data", icon: Database },
  { key: "software", icon: Code2 },
  { key: "security", icon: Shield },
  { key: "entrepreneurship", icon: Lightbulb },
  { key: "leadership", icon: Users },
] as const;

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const { settings, experiences } = await getPublicBundle();
  const name = pickWithFallback(settings.ownerName, locale) || "BADRYAH";
  const tagline = pick(settings.tagline, locale) || t("taglineFallback");
  const headline = pick(settings.headline, locale);
  const featured = (experiences.some((e) => e.featured) ? experiences.filter((e) => e.featured) : experiences).slice(0, 3);
  const pins = experiences
    .filter((e) => e.showOnMap && hasCoordinates(e.location))
    .map((e) => ({ id: e.id, lat: e.location!.latitude!, lng: e.location!.longitude! }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({ "@context": "https://schema.org", "@type": "WebSite", name: "BADRYAH — The Journey", url: `${getSiteUrl()}/${locale}`, inLanguage: locale })}
      />
      <section className="bg-starfield relative min-h-[100dvh] overflow-hidden">
        <div className="grid-fade absolute inset-0 opacity-40" aria-hidden />
        <div className="relative mx-auto grid min-h-[100dvh] max-w-7xl items-center gap-6 px-4 pb-16 pt-[calc(var(--header-h)+2rem)] sm:px-6 lg:grid-cols-[1.05fr_1fr]">
          <div className="relative z-10 order-2 space-y-7 lg:order-1">
            <p className="eyebrow animate-fade-up">{t("eyebrow")}</p>
            <h1 className="animate-fade-up font-display text-6xl font-semibold leading-[0.95] tracking-[0.06em] text-white [animation-delay:80ms] sm:text-7xl lg:text-8xl">
              <span className="text-gradient">{name}</span>
            </h1>
            <p className="animate-fade-up max-w-lg font-display text-2xl text-silver [animation-delay:160ms] sm:text-3xl">{tagline}</p>
            {headline && <p className="animate-fade-up max-w-lg text-base leading-relaxed text-mist [animation-delay:220ms]">{headline}</p>}
            <div className="animate-fade-up flex flex-wrap gap-3 [animation-delay:280ms]">
              <Link href="/journey" className={buttonClasses("glow", "lg")}>
                {t("cta")}
                <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
              </Link>
              <Link href="/experiences" className={buttonClasses("secondary", "lg")}>
                {t("secondaryCta")}
              </Link>
            </div>
          </div>
          <div className="relative order-1 h-[46vh] min-h-[300px] lg:order-2 lg:h-[78vh]">
            <HeroGlobe pins={pins} label={t("globeLabel")} />
          </div>
        </div>
      </section>

      <section className="relative border-t border-line bg-abyss/40 py-20" aria-labelledby="areas-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="areas-title" className="eyebrow mb-8">
            {t("areasTitle")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.map(({ key, icon: Icon }) => (
              <li key={key} className="panel flex items-center gap-4 p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-violet/25 to-cyan/10 text-cyan">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="font-display text-base text-white">{t(`areas.${key}`)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative py-20" aria-labelledby="featured-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 id="featured-title" className="font-display text-3xl font-semibold text-white">
              {t("highlightsTitle")}
            </h2>
            {experiences.length > 0 && (
              <Link href="/experiences" className="text-sm text-cyan hover:underline">
                {t("secondaryCta")}
              </Link>
            )}
          </div>
          {featured.length === 0 ? (
            <p className="panel px-6 py-10 text-center text-sm text-mist">{t("highlightsEmpty")}</p>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((e) => (
                <li key={e.id}>
                  <ExperienceCard experience={e} locale={locale} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
