import NextLink from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { TypeActiveToggle } from "@/features/admin/components/type-active-toggle";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DynamicIcon } from "@/components/ui/icon";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";

export const metadata = { title: "Experience types" };

export default async function TypesPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.types");
  const tc = await getTranslations("admin.common");
  const locale = (await getLocale()) as Locale;
  const [types, experiences] = await Promise.all([repo.listTypes("admin"), repo.listExperiences("admin")]);
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <NextLink href="/admin/experience-types/new" className={buttonClasses("primary", "sm")}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </NextLink>
        }
      />
      <ul className="grid gap-3 md:grid-cols-2">
        {types.map((ty) => {
          const usage = experiences.filter((e) => e.typeId === ty.id).length;
          return (
            <li key={ty.id} className="admin-card flex items-start justify-between gap-4 p-5">
              <div className="flex min-w-0 gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-violet/10" style={ty.color ? { color: ty.color } : undefined}>
                  <DynamicIcon name={ty.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <NextLink href={`/admin/experience-types/${ty.id}`} className="font-medium text-white hover:underline">
                    {pickWithFallback(ty.name, locale)}
                  </NextLink>
                  <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-mist">
                    <span dir="ltr">{ty.slug}</span> · {t("fieldCount", { count: ty.fields.length })} · {t("inUse", { count: usage })}
                  </p>
                  <div className="mt-2 flex gap-1.5">
                    <Badge tone={ty.isActive ? "success" : "neutral"}>{ty.isActive ? tc("active") : tc("inactive")}</Badge>
                    <Badge tone="violet">{t(`visualStyles.${ty.visualStyle}`)}</Badge>
                  </div>
                </div>
              </div>
              <TypeActiveToggle id={ty.id} isActive={ty.isActive} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
