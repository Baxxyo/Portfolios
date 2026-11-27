import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { localizedMetadata } from "@/lib/seo/metadata";
import { EmptyState, PageShell } from "@/features/public/components/page-shell";
import { ExperienceCard } from "@/features/experiences/components/experience-card";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tp = await getTranslations({ locale, namespace: "pages" });
  return localizedMetadata({ locale, path: "/projects", title: t("projectsTitle"), description: tp("projectsIntro") });
}

/** Projects = published experiences whose type uses the "project" visual style (configurable in the CMS). */
export default async function ProjectsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");
  const bundle = await getPublicBundle();
  const projects = bundle.experiences.filter((e) => e.type?.visualStyle === "project");
  return (
    <PageShell eyebrow={tn("journey")} title={tn("projects")} intro={t("projectsIntro")}>
      {projects.length === 0 ? (
        <EmptyState title={bundle.configured ? tc("nothingYet") : tc("notConfiguredTitle")} body={bundle.configured ? undefined : tc("notConfiguredBody")} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((e, i) => (
            <li key={e.id}>
              <ExperienceCard experience={e} locale={locale} priority={i < 3} />
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
