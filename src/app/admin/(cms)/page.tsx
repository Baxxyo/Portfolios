import NextLink from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { buttonClasses } from "@/components/ui/button";
import { STATUSES, isFilled, type PublishStatus } from "@/lib/domain/types";
import { getDataMode, isGeocodingConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Overview" };

export default async function OverviewPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.overview");
  const ts = await getTranslations("publishing.status");
  const format = await getFormatter();
  const [experiences, achievements, types, locations, skills, media, stops, audit] = await Promise.all([
    repo.listExperiences("admin"),
    repo.listAchievements("admin"),
    repo.listTypes("admin"),
    repo.listLocations("admin"),
    repo.listSkills("admin"),
    repo.listMedia("admin"),
    repo.listJourneyStops("admin"),
    repo.listAudit(12),
  ]);
  const count = (list: { status: PublishStatus }[]) => Object.fromEntries(STATUSES.map((s) => [s, list.filter((x) => x.status === s).length])) as Record<PublishStatus, number>;
  const expCounts = count(experiences);
  const achCounts = count(achievements);
  const missing = [
    ...experiences.filter((e) => !isFilled(e.title)).map((e) => ({ href: `/admin/experiences/${e.id}`, label: e.title.en || e.title.ar || e.slug })),
    ...achievements.filter((a) => !isFilled(a.title)).map((a) => ({ href: `/admin/achievements/${a.id}`, label: a.title.en || a.title.ar || a.slug })),
  ];
  const mode = getDataMode();

  const statCard = (label: string, value: number, extra?: React.ReactNode, href?: string) => (
    <NextLink href={href ?? "#"} className="admin-card block p-5 transition hover:border-violet/40">
      <p className="text-xs uppercase tracking-wide text-mist">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
      {extra && <div className="mt-2 text-xs text-mist">{extra}</div>}
    </NextLink>
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <NextLink href="/admin/experiences/new" className={buttonClasses("primary", "sm")}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("newExperience")}
            </NextLink>
            <NextLink href="/admin/experience-types/new" className={buttonClasses("secondary", "sm")}>
              {t("newType")}
            </NextLink>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCard(
          t("experiences"),
          experiences.length,
          <span className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => (
              <span key={s}>
                {ts(s)}: {expCounts[s]}
              </span>
            ))}
          </span>,
          "/admin/experiences",
        )}
        {statCard(t("achievements"), achievements.length, `${ts("published")}: ${achCounts.published}`, "/admin/achievements")}
        {statCard(t("locations"), locations.length, t("missingCoordinates", { count: locations.filter((l) => l.latitude == null).length }), "/admin/locations")}
        {statCard(t("journeyStops"), stops.length, undefined, "/admin/journey")}
        {statCard(t("types"), types.length, undefined, "/admin/experience-types")}
        {statCard(t("skills"), skills.length, undefined, "/admin/skills")}
        {statCard(t("media"), media.length, undefined, "/admin/media")}
        <div className="admin-card space-y-2 p-5 text-sm">
          <p className="text-xs uppercase tracking-wide text-mist">{t("environment")}</p>
          <p className="flex justify-between gap-2">
            {t("dataSource")} <Badge tone={mode === "supabase" ? "success" : "warning"}>{t(`modes.${mode}`)}</Badge>
          </p>
          <p className="flex justify-between gap-2">
            {t("geocoding")} <Badge tone={isGeocodingConfigured() ? "success" : "neutral"}>{isGeocodingConfigured() ? t("configured") : t("modes.unconfigured")}</Badge>
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="admin-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">{t("missingTranslations")}</h2>
          {missing.length === 0 ? (
            <p className="text-sm text-mist">{t("missingTranslationsEmpty")}</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {missing.slice(0, 10).map((m) => (
                <li key={m.href}>
                  <NextLink href={m.href} className="text-warning hover:underline">
                    {m.label}
                  </NextLink>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="admin-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">{t("recentActivity")}</h2>
          {audit.length === 0 ? (
            <p className="text-sm text-mist">{t("noActivity")}</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {audit.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    <span className="text-mist">{a.entity}</span> · <span className="text-white">{a.action}</span> {a.summary && <span className="text-mist">— {a.summary}</span>}
                  </span>
                  <time className="shrink-0 text-xs text-mist" dateTime={a.createdAt}>
                    {format.relativeTime(new Date(a.createdAt))}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
