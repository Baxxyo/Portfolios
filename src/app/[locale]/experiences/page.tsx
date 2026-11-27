import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { localizedMetadata } from "@/lib/seo/metadata";
import { EmptyState, PageShell } from "@/features/public/components/page-shell";
import { ExperienceFilter } from "@/features/public/components/experience-filter";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tp = await getTranslations({ locale, namespace: "pages" });
  return localizedMetadata({ locale, path: "/experiences", title: t("experiencesTitle"), description: tp("experiencesIntro") });
}

export default async function ExperiencesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");
  const bundle = await getPublicBundle();
  return (
    <PageShell eyebrow={tn("journey")} title={tn("experiences")} intro={t("experiencesIntro")}>
      {!bundle.configured ? (
        <EmptyState title={tc("notConfiguredTitle")} body={tc("notConfiguredBody")} />
      ) : bundle.experiences.length === 0 ? (
        <EmptyState title={tc("nothingYet")} />
      ) : (
        <ExperienceFilter experiences={bundle.experiences} types={bundle.types} />
      )}
    </PageShell>
  );
}
