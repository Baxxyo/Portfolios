"use client";

import NextLink from "next/link";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import type { Experience, ExperienceType, PublishStatus } from "@/lib/domain/types";
import { STATUSES, isFilled, pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "./status-badge";

export function ExperienceList({ experiences, types }: { experiences: Experience[]; types: ExperienceType[] }) {
  const t = useTranslations("admin.experiences");
  const tc = useTranslations("admin.common");
  const ts = useTranslations("publishing.status");
  const locale = useLocale() as Locale;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PublishStatus | "">("");
  const [type, setType] = useState("");
  const typeMap = useMemo(() => new Map(types.map((ty) => [ty.id, ty])), [types]);
  const filtered = experiences.filter((e) => {
    const hay = `${e.slug} ${e.title.en} ${e.title.ar}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase())) && (!status || e.status === status) && (!type || e.typeId === type);
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <label className="relative">
          <span className="sr-only">{tc("search")}</span>
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} className="admin-input ps-9" type="search" />
        </label>
        <label>
          <span className="sr-only">{tc("status")}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as PublishStatus | "")} className="admin-input">
            <option value="">
              {tc("status")}: {tc("all")}
            </option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {ts(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t("fields.type")}</span>
          <select value={type} onChange={(e) => setType(e.target.value)} className="admin-input">
            <option value="">
              {t("fields.type")}: {tc("all")}
            </option>
            {types.map((ty) => (
              <option key={ty.id} value={ty.id}>
                {pickWithFallback(ty.name, locale)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="admin-card p-8 text-center text-sm text-mist">{experiences.length ? t("noResults") : tc("empty")}</p>
      ) : (
        <div className="admin-card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line text-start text-xs uppercase tracking-wide text-mist">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{tc("title")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("fields.type")}</th>
                <th className="px-4 py-3 text-start font-medium">{tc("status")}</th>
                <th className="px-4 py-3 text-start font-medium">{tc("updated")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((e) => (
                <tr key={e.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <NextLink href={`/admin/experiences/${e.id}`} className="font-medium text-white hover:underline">
                      {pickWithFallback(e.title, locale) || e.slug}
                    </NextLink>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-mist">
                      <span dir="ltr">/{e.slug}</span>
                      {e.isSample && <Badge tone="cyan">{tc("sample")}</Badge>}
                      {!isFilled(e.title) && <Badge tone="warning">{tc("missingTranslation")}</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-silver/80">{typeMap.get(e.typeId) ? pickWithFallback(typeMap.get(e.typeId)!.name, locale) : "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={e.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-mist">
                    <time dateTime={e.updatedAt}>{new Date(e.updatedAt).toLocaleDateString(locale === "ar" ? "ar-SA-u-nu-latn" : "en-GB")}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
