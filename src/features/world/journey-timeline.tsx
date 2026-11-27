"use client";

import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import type { JourneyStopView } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

const THEME: Record<JourneyStopView["theme"], string> = {
  violet: "from-violet to-violet-soft",
  cyan: "from-cyan to-cyan/60",
  silver: "from-silver to-mist",
  aurora: "from-violet via-cyan to-silver",
};

/** Bottom-of-screen controller for the Guided Journey. */
export function JourneyTimeline({
  stops,
  index,
  playing,
  progress,
  locale,
  onGo,
  onPrev,
  onNext,
  onToggle,
  onExit,
}: {
  stops: JourneyStopView[];
  index: number;
  playing: boolean;
  progress: number; // 0..1 within the current chapter
  locale: Locale;
  onGo: (i: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
  onExit: () => void;
}) {
  const t = useTranslations("world");
  const current = stops[index];
  const overall = stops.length ? (index + progress) / stops.length : 0;
  return (
    <div className="panel pointer-events-auto mx-auto w-full max-w-4xl p-3 sm:p-4" role="region" aria-label={t("guided")}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.2em] text-cyan" aria-live="polite">
            {t("stopOf", { current: index + 1, total: stops.length })}
          </p>
          <p className="truncate font-display text-sm font-semibold text-white sm:text-base">{current ? pickWithFallback(current.title, locale) : ""}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={onPrev} disabled={index === 0} aria-label={t("previous")} className="grid h-9 w-9 place-items-center rounded-full text-silver hover:bg-white/10 disabled:opacity-30">
            <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={playing ? t("pause") : t("resume")}
            className="grid h-10 w-10 place-items-center rounded-full bg-white text-midnight transition hover:bg-cyan"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 rtl:-scale-x-100" />}
          </button>
          <button type="button" onClick={onNext} disabled={index >= stops.length - 1} aria-label={t("next")} className="grid h-9 w-9 place-items-center rounded-full text-silver hover:bg-white/10 disabled:opacity-30">
            <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />
          </button>
          <button type="button" onClick={onExit} className="ms-1 inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs text-silver hover:border-danger/60 hover:text-white">
            <X className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden sm:inline">{t("exitJourney")}</span>
            <span className="sr-only sm:hidden">{t("exitJourney")}</span>
          </button>
        </div>
      </div>
      <div className="mt-3" role="progressbar" aria-label={t("progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overall * 100)}>
        <ol className="flex gap-1.5" aria-label={t("chapters")}>
          {stops.map((s, i) => (
            <li key={s.id} className="flex-1">
              <button
                type="button"
                onClick={() => onGo(i)}
                aria-current={i === index ? "step" : undefined}
                aria-label={`${i + 1}. ${pickWithFallback(s.title, locale)}`}
                className="group block w-full py-1.5"
              >
                <span className="block h-1 overflow-hidden rounded-full bg-white/10">
                  <span
                    className={cn("block h-full rounded-full bg-gradient-to-r transition-[width] duration-300", THEME[s.theme])}
                    style={{ width: i < index ? "100%" : i === index ? `${Math.max(6, progress * 100)}%` : "0%" }}
                  />
                </span>
                <span className="mt-1.5 hidden truncate text-start text-[11px] text-mist group-hover:text-white md:block">{pickWithFallback(s.title, locale)}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
