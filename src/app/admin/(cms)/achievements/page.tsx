import NextLink from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { buttonClasses } from "@/components/ui/button";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";

export const metadata = { title: "Achievements" };

export default async function AchievementsAdminPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.achievements");
  const tc = await getTranslations("admin.common");
  const locale = (await getLocale()) as Locale;
  const achievements = await repo.listAchievements("admin");
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <NextLink href="/admin/achievements/new" className={buttonClasses("primary", "sm")}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </NextLink>
        }
      />
      {achievements.length === 0 ? (
        <p className="admin-card p-8 text-center text-sm text-mist">{tc("empty")}</p>
      ) : (
        <ul className="admin-card divide-y divide-line">
          {achievements.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 p-4">
              <NextLink href={`/admin/achievements/${a.id}`} className="font-medium text-white hover:underline">
                {pickWithFallback(a.title, locale) || a.slug}
              </NextLink>
              <span className="flex items-center gap-3 text-xs text-mist">
                {a.date}
                <StatusBadge status={a.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
