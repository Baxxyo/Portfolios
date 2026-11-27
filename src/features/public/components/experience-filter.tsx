"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { ExperienceType, ExperienceView } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { ExperienceCard } from "@/features/experiences/components/experience-card";

/** Client-side type filter over server-fetched published experiences (no refetching). */
export function ExperienceFilter({ experiences, types }: { experiences: ExperienceView[]; types: ExperienceType[] }) {
  const t = useTranslations("experience");
  const locale = useLocale() as Locale;
  const [active, setActive] = useState<string | null>(null);
  const usedTypes = useMemo(() => types.filter((ty) => experiences.some((e) => e.typeId === ty.id)), [types, experiences]);
  const visible = active ? experiences.filter((e) => e.typeId === active) : experiences;

  return (
    <div className="space-y-8">
      {usedTypes.length > 1 && (
        <div role="group" aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
          {[{ id: null, label: t("filterAll") }, ...usedTypes.map((ty) => ({ id: ty.id, label: pickWithFallback(ty.name, locale) }))].map((f) => (
            <button
              key={f.id ?? "all"}
              type="button"
              aria-pressed={active === f.id}
              onClick={() => setActive(f.id)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition",
                active === f.id ? "border-cyan/60 bg-cyan/10 text-white" : "border-line-strong text-silver/70 hover:text-white",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      <p className="text-sm text-mist" aria-live="polite">
        {t("count", { count: visible.length })}
      </p>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((e, i) => (
          <li key={e.id}>
            <ExperienceCard experience={e} locale={locale} priority={i < 3} />
          </li>
        ))}
      </ul>
    </div>
  );
}
