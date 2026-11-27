import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle, getPublishedExperience } from "@/lib/data/public";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { localizedMetadata, jsonLd } from "@/lib/seo/metadata";
import { getSiteUrl } from "@/lib/env";
import { ExperienceDetail } from "@/features/experiences/components/experience-detail";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateStaticParams() {
  try {
    const bundle = await getPublicBundle();
    return bundle.experiences.map((e) => ({ slug: e.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const e = await getPublishedExperience(slug);
  if (!e) return { title: "404", robots: { index: false } };
  return localizedMetadata({
    locale,
    path: `/experiences/${e.slug}`,
    title: pick(e.seoTitle, locale) || pickWithFallback(e.title, locale),
    description: pick(e.seoDescription, locale) || pick(e.summary, locale),
    image: e.cover?.url ?? null,
    type: "article",
  });
}

export default async function ExperiencePage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  // Only published experiences are in the public bundle (filtered at the database), so drafts 404.
  const experience = await getPublishedExperience(slug);
  if (!experience) notFound();
  const t = await getTranslations("common");
  const structured = {
    "@context": "https://schema.org",
    "@type": experience.type?.visualStyle === "project" ? "CreativeWork" : experience.type?.visualStyle === "event" ? "Event" : "CreativeWork",
    name: pickWithFallback(experience.title, locale),
    description: pick(experience.summary, locale),
    url: `${getSiteUrl()}/${locale}/experiences/${experience.slug}`,
    inLanguage: locale,
    ...(experience.startDate ? { startDate: experience.startDate } : {}),
    ...(experience.endDate ? { endDate: experience.endDate } : {}),
    ...(experience.location ? { locationCreated: { "@type": "Place", name: pick(experience.location.name, locale) } } : {}),
    keywords: experience.skills.map((s) => pick(s.name, locale)).join(", ") || undefined,
  };
  return (
    <div className="bg-starfield pt-[calc(var(--header-h)+2.5rem)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} />
      <div className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
        <Link href="/experiences" className="mb-10 inline-flex items-center gap-2 text-sm text-mist hover:text-white">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t("backToAll")}
        </Link>
        <ExperienceDetail experience={experience} locale={locale} />
      </div>
    </div>
  );
}
