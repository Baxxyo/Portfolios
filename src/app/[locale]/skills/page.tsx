import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { pickWithFallback } from "@/lib/domain/types";
import { localizedMetadata } from "@/lib/seo/metadata";
import { DynamicIcon } from "@/components/ui/icon";
import { EmptyState, PageShell } from "@/features/public/components/page-shell";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tp = await getTranslations({ locale, namespace: "pages" });
  return localizedMetadata({ locale, path: "/skills", title: t("skillsTitle"), description: tp("skillsIntro") });
}

export default async function SkillsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");
  const { skills, configured } = await getPublicBundle();
  const groups = new Map<string, typeof skills>();
  for (const s of skills) groups.set(s.category, [...(groups.get(s.category) ?? []), s]);
  return (
    <PageShell eyebrow={tn("journey")} title={tn("skills")} intro={t("skillsIntro")}>
      {skills.length === 0 ? (
        <EmptyState title={configured ? tc("nothingYet") : tc("notConfiguredTitle")} body={configured ? undefined : tc("notConfiguredBody")} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {[...groups.entries()].map(([category, list]) => (
            <section key={category} className="panel p-6" aria-labelledby={`cat-${category}`}>
              <h2 id={`cat-${category}`} className="eyebrow mb-5">
                {category}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {list.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-3 py-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet/10 text-violet-soft">
                      <DynamicIcon name={s.icon} className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm text-white">{pickWithFallback(s.name, locale)}</span>
                      <span className="block text-xs text-mist">{t("usedIn", { count: s.experienceCount })}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </PageShell>
  );
}
