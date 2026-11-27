import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { localizedMetadata } from "@/lib/seo/metadata";
import { WorldExperience } from "@/features/world/world-experience";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tw = await getTranslations({ locale, namespace: "world" });
  return localizedMetadata({ locale, path: "/journey", title: t("journeyTitle"), description: tw("exploreHint") });
}

export default async function JourneyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const bundle = await getPublicBundle();
  return <WorldExperience experiences={bundle.experiences} journey={bundle.journey} />;
}
