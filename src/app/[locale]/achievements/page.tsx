import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Award, ExternalLink, FileText } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getPublicBundle } from "@/lib/data/public";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { formatDate } from "@/lib/format";
import { localizedMetadata } from "@/lib/seo/metadata";
import { EmptyState, PageShell } from "@/features/public/components/page-shell";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const tp = await getTranslations({ locale, namespace: "pages" });
  return localizedMetadata({ locale, path: "/achievements", title: t("achievementsTitle"), description: tp("achievementsIntro") });
}

export default async function AchievementsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");
  const te = await getTranslations("experience");
  const { achievements, configured } = await getPublicBundle();
  return (
    <PageShell eyebrow={tn("journey")} title={tn("achievements")} intro={t("achievementsIntro")}>
      {achievements.length === 0 ? (
        <EmptyState title={configured ? tc("nothingYet") : tc("notConfiguredTitle")} body={configured ? undefined : tc("notConfiguredBody")} />
      ) : (
        <ol className="relative space-y-6 border-s border-line ps-8">
          {achievements.map((a) => {
            const image = a.media.find((m) => m.kind === "image" && m.url);
            const docs = a.media.filter((m) => m.kind === "pdf" && m.url);
            const issuer = pick(a.issuer, locale);
            return (
              <li key={a.id} className="relative">
                <span aria-hidden className="absolute -start-[2.55rem] top-6 grid h-5 w-5 place-items-center rounded-full border border-violet/50 bg-midnight">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-soft" />
                </span>
                <article className="panel grid gap-5 p-6 sm:grid-cols-[1fr_auto]">
                  <div className="space-y-2">
                    {a.date && <p className="text-xs text-mist">{formatDate(a.date, locale)}</p>}
                    <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-white">
                      <Award className="h-5 w-5 text-violet-soft" aria-hidden />
                      {pickWithFallback(a.title, locale)}
                    </h2>
                    {issuer && <p className="text-sm text-cyan">{t("issuedBy", { issuer })}</p>}
                    {pick(a.description, locale) && <p className="whitespace-pre-line text-sm leading-relaxed text-silver/80">{pick(a.description, locale)}</p>}
                    <div className="flex flex-wrap gap-4 pt-2 text-sm">
                      {a.experience && (
                        <Link href={`/experiences/${a.experience.slug}`} className="text-silver hover:text-white hover:underline">
                          {t("relatedExperience")}: {pickWithFallback(a.experience.title, locale)}
                        </Link>
                      )}
                      {a.externalUrl && (
                        <a href={a.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                          {new URL(a.externalUrl).hostname}
                        </a>
                      )}
                      {docs.map((d) => (
                        <a key={d.id} href={d.url!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-cyan hover:underline">
                          <FileText className="h-3.5 w-3.5" aria-hidden />
                          {pick(d.title, locale) || te("openDocument")}
                        </a>
                      ))}
                    </div>
                  </div>
                  {image && (
                    <div className="relative h-32 w-full overflow-hidden rounded-xl border border-line sm:w-48">
                      <Image src={image.url!} alt={pick(image.alt, locale)} fill sizes="192px" className="object-cover" />
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </PageShell>
  );
}
