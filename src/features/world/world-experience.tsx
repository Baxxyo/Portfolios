"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { Compass, Globe2, Layers, List, Map as MapIcon, Minus, Play, Plus, RotateCcw } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ExperienceView, JourneyStopView } from "@/lib/domain/types";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { hasCoordinates } from "@/lib/data/views";
import { cn } from "@/lib/cn";
import { Dialog } from "@/components/ui/dialog";
import { buttonClasses } from "@/components/ui/button";
import { ExperienceDetail } from "@/features/experiences/components/experience-detail";
import { SAUDI_VIEW_CENTER, isInSaudi } from "./geo";
import { SaudiMap, type MapPin, type SaudiMapHandle } from "./saudi-map";
import { JourneyTimeline } from "./journey-timeline";
import { StaticGlobe } from "./static-globe";
import { detectWebGL, prefersReducedMotion, readLitePreference, writeLitePreference } from "./webgl";
import type { GlobeHandle } from "./globe-scene";

const GlobeScene = dynamic(() => import("./globe-scene"), { ssr: false });

const STOP_MS = 10000;
type Stage = "globe" | "map";
type Mode = "explore" | "guided";

export function WorldExperience({ experiences, journey }: { experiences: ExperienceView[]; journey: JourneyStopView[] }) {
  const t = useTranslations("world");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;

  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [lite, setLite] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [stage, setStage] = useState<Stage>("globe");
  const [mode, setMode] = useState<Mode>("explore");
  const [stopIndex, setStopIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const globe = useRef<GlobeHandle>(null);
  const map = useRef<SaudiMapHandle>(null);

  useEffect(() => {
    const supported = detectWebGL();
    const pref = readLitePreference();
    const rm = prefersReducedMotion();
    // Deferred to the next frame so the static shell paints first.
    const id = requestAnimationFrame(() => {
      setWebgl(supported);
      setReducedMotion(rm);
      setLite(!supported || pref === true);
      if (!supported || pref === true) setStage("map");
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const use3d = webgl === true && !lite;

  // Pins: only published experiences (server-filtered) with show_on_map and real coordinates.
  const located = useMemo(() => experiences.filter((e) => e.showOnMap && hasCoordinates(e.location)), [experiences]);
  const saudiPins: MapPin[] = useMemo(
    () =>
      located
        .filter((e) => isInSaudi(e.location!.latitude!, e.location!.longitude!))
        .map((e) => ({
          id: e.id,
          lat: e.location!.latitude!,
          lng: e.location!.longitude!,
          label: pickWithFallback(e.title, locale),
          place: pick(e.location!.city, locale) || pickWithFallback(e.location!.name, locale),
        })),
    [located, locale],
  );
  const worldExperiences = useMemo(() => located.filter((e) => !isInSaudi(e.location!.latitude!, e.location!.longitude!)), [located]);
  const globePins = useMemo(
    () => located.map((e) => ({ id: e.id, lat: e.location!.latitude!, lng: e.location!.longitude!, highlight: isInSaudi(e.location!.latitude!, e.location!.longitude!) })),
    [located],
  );
  const stops = useMemo(() => journey.filter((s) => s.isActive), [journey]);
  const currentStop = mode === "guided" ? stops[stopIndex] : undefined;
  const activeIds = useMemo(() => new Set(currentStop?.experiences.map((e) => e.id) ?? []), [currentStop]);
  const mapPins = useMemo(() => saudiPins.map((p) => ({ ...p, active: activeIds.has(p.id) })), [saudiPins, activeIds]);

  const selected = selectedId ? experiences.find((e) => e.id === selectedId) ?? null : null;
  const siblings = selected?.location
    ? located.filter((e) => e.id !== selected.id && e.location?.latitude === selected.location!.latitude && e.location?.longitude === selected.location!.longitude)
    : [];

  // Stage transitions -------------------------------------------------------------
  const enterSaudi = useCallback(
    async (focus?: { lat: number; lng: number }) => {
      if (busy) return;
      if (stage === "globe" && use3d && globe.current) {
        setBusy(true);
        await globe.current.flyTo(SAUDI_VIEW_CENTER.lat, SAUDI_VIEW_CENTER.lng, 1.7, 1.8);
        setBusy(false);
      }
      setStage("map");
      if (focus) setTimeout(() => map.current?.focusOn(focus.lat, focus.lng, 2.6), 350);
    },
    [busy, stage, use3d],
  );
  const backToGlobe = useCallback(() => {
    if (!use3d) return;
    setStage("globe");
    map.current?.reset();
    setTimeout(() => globe.current?.reset(), 50);
  }, [use3d]);

  // Guided Journey ----------------------------------------------------------------
  const goToStop = useCallback(
    async (i: number) => {
      const stop = stops[i];
      if (!stop) return;
      setStopIndex(i);
      setProgress(0);
      const loc = stop.location;
      if (!hasCoordinates(loc)) return;
      if (isInSaudi(loc.latitude, loc.longitude)) {
        if (stage === "globe") await enterSaudi({ lat: loc.latitude, lng: loc.longitude });
        else map.current?.focusOn(loc.latitude, loc.longitude, 2.6);
      } else if (use3d) {
        setStage("globe");
        await globe.current?.flyTo(loc.latitude, loc.longitude, 2.1, 2.4);
      }
    },
    [stops, stage, enterSaudi, use3d],
  );

  const startJourney = () => {
    if (!stops.length) return;
    setMode("guided");
    setSelectedId(null);
    setPlaying(!reducedMotion);
    void goToStop(0);
  };
  const exitJourney = () => {
    setMode("explore");
    setPlaying(false);
    setProgress(0);
  };

  useEffect(() => {
    if (mode !== "guided" || !playing || selectedId) return;
    const started = performance.now() - progress * STOP_MS;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / STOP_MS);
      setProgress(p);
      if (p >= 1) {
        if (stopIndex < stops.length - 1) void goToStop(stopIndex + 1);
        else setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // progress intentionally excluded: it is the loop's own output
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, playing, selectedId, stopIndex, stops.length, goToStop]);

  const toggleLite = () => {
    const next = !lite;
    setLite(next);
    writeLitePreference(next);
    if (next) setStage("map");
  };

  const onGlobeKey = (e: React.KeyboardEvent) => {
    const g = globe.current;
    if (!g) return;
    const map: Record<string, () => void> = {
      ArrowLeft: () => g.rotate(locale === "ar" ? 8 : -8, 0),
      ArrowRight: () => g.rotate(locale === "ar" ? -8 : 8, 0),
      ArrowUp: () => g.rotate(0, 6),
      ArrowDown: () => g.rotate(0, -6),
      "+": () => g.zoom(0.85),
      "=": () => g.zoom(0.85),
      "-": () => g.zoom(1.18),
      Enter: () => void enterSaudi(),
    };
    const fn = map[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  const zoom = (dir: 1 | -1) => {
    if (stage === "globe") globe.current?.zoom(dir > 0 ? 0.82 : 1.2);
    else map.current?.zoomBy(dir > 0 ? 1.6 : 1 / 1.6);
  };
  const reset = () => (stage === "globe" ? globe.current?.reset() : map.current?.reset());

  const controlBtn = "grid h-10 w-10 place-items-center rounded-xl border border-line-strong bg-midnight/70 text-silver backdrop-blur transition hover:border-cyan/50 hover:text-white disabled:opacity-40";

  return (
    <section className="relative h-[100dvh] min-h-[560px] w-full overflow-hidden bg-midnight" aria-label={t("title")}>
      <div className="bg-starfield absolute inset-0" aria-hidden />

      {/* Globe stage */}
      <div
        className={cn("absolute inset-0 transition-all duration-700", stage === "globe" ? "opacity-100" : "pointer-events-none scale-110 opacity-0")}
        aria-hidden={stage !== "globe"}
      >
        {use3d ? (
          <div
            className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-cyan/60"
            tabIndex={stage === "globe" ? 0 : -1}
            role="application"
            aria-label={`${t("globeLabel")}. ${t("keyboardHint")}`}
            onKeyDown={onGlobeKey}
          >
            {!globeReady && (
              <div className="absolute inset-0 grid place-items-center">
                <StaticGlobe className="w-[min(70vw,520px)] opacity-80" />
                <p className="absolute bottom-[22%] text-sm text-mist" role="status">
                  {t("loading3d")}
                </p>
              </div>
            )}
            <GlobeScene
              ref={globe}
              pins={globePins}
              interactive={mode === "explore" && !busy}
              autoRotate={mode === "explore" && !busy}
              reducedMotion={reducedMotion}
              paused={stage !== "globe"}
              onReady={() => setGlobeReady(true)}
              onSelectSaudi={() => mode === "explore" && void enterSaudi()}
              onSelectPin={(id) => setSelectedId(id)}
            />
          </div>
        ) : webgl !== null ? (
          <div className="absolute inset-0 grid place-items-center">
            <StaticGlobe className="w-[min(70vw,480px)]" spinning={!reducedMotion} />
          </div>
        ) : null}
      </div>

      {/* Saudi map stage */}
      <AnimatePresence>
        {stage === "map" && (
          <motion.div
            key="map"
            className="absolute inset-0 pb-40 pt-[calc(var(--header-h)+5.5rem)] sm:pb-36"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <SaudiMap
              ref={map}
              pins={mapPins}
              onSelect={setSelectedId}
              reducedMotion={reducedMotion}
              label={t("mapLabel")}
              clusterLabel={(count, place) => t("clusterLabel", { count, place })}
            />
            {saudiPins.length === 0 && (
              <p className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto max-w-xs text-center text-sm text-mist">{t("noPins")}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top bar: mode switch + hint */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--header-h)+0.75rem)] z-20 px-4 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-2">
          <div role="radiogroup" aria-label={t("modeLabel")} className="panel pointer-events-auto inline-flex rounded-full p-1">
            {(["explore", "guided"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                disabled={m === "guided" && stops.length === 0}
                onClick={() => (m === "guided" ? startJourney() : exitJourney())}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition disabled:opacity-40",
                  mode === m ? "bg-white text-midnight" : "text-silver/80 hover:text-white",
                )}
              >
                {m === "explore" ? <Compass className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
                {m === "explore" ? t("explore") : t("guided")}
              </button>
            ))}
          </div>
          <p className="max-w-md text-xs leading-relaxed text-mist sm:text-sm" aria-live="polite">
            {mode === "explore" ? t("exploreHint") : t("guidedHint")}
            {stops.length === 0 && mode === "explore" && <span className="block pt-1 text-mist/80">{t("journeyNotConfigured")}</span>}
          </p>
          {webgl === false && <p className="panel pointer-events-auto px-3 py-2 text-xs text-warning">{t("webglUnavailable")}</p>}
        </div>
      </div>

      {/* Side controls */}
      <div className="absolute end-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2 sm:end-6">
        {(stage === "map" || use3d) && (
          <>
            <button type="button" className={controlBtn} onClick={() => zoom(1)} aria-label={t("zoomIn")} title={t("zoomIn")}>
              <Plus className="h-4 w-4" />
            </button>
            <button type="button" className={controlBtn} onClick={() => zoom(-1)} aria-label={t("zoomOut")} title={t("zoomOut")}>
              <Minus className="h-4 w-4" />
            </button>
            <button type="button" className={controlBtn} onClick={reset} aria-label={t("resetView")} title={t("resetView")}>
              <RotateCcw className="h-4 w-4" />
            </button>
          </>
        )}
        {stage === "globe" ? (
          <button type="button" className={controlBtn} onClick={() => void enterSaudi()} aria-label={t("enterSaudi")} title={t("enterSaudi")} disabled={busy}>
            <MapIcon className="h-4 w-4" />
          </button>
        ) : (
          use3d && (
            <button type="button" className={controlBtn} onClick={backToGlobe} aria-label={t("backToGlobe")} title={t("backToGlobe")}>
              <Globe2 className="h-4 w-4" />
            </button>
          )
        )}
        {webgl && (
          <button type="button" className={controlBtn} onClick={toggleLite} aria-pressed={lite} aria-label={lite ? t("fullMode") : t("liteMode")} title={lite ? t("fullMode") : t("liteMode")}>
            <Layers className="h-4 w-4" />
          </button>
        )}
        <Link href="/experiences" className={controlBtn} aria-label={t("listView")} title={t("listView")}>
          <List className="h-4 w-4" />
        </Link>
      </div>

      {/* Bottom area */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 space-y-3 p-3 sm:p-6">
        {mode === "guided" && currentStop ? (
          <>
            <motion.div
              key={currentStop.id}
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="panel pointer-events-auto mx-auto max-w-4xl p-4 sm:p-5"
            >
              <h2 className="font-display text-lg font-semibold text-white sm:text-xl">{pickWithFallback(currentStop.title, locale)}</h2>
              {pick(currentStop.description, locale) && <p className="mt-1 line-clamp-3 text-sm text-silver/75">{pick(currentStop.description, locale)}</p>}
              {currentStop.experiences.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {currentStop.experiences.map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(e.id)}
                        className="rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 text-xs text-white transition hover:bg-cyan/20"
                      >
                        {pickWithFallback(e.title, locale)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
            <JourneyTimeline
              stops={stops}
              index={stopIndex}
              playing={playing}
              progress={progress}
              locale={locale}
              onGo={(i) => void goToStop(i)}
              onPrev={() => void goToStop(Math.max(0, stopIndex - 1))}
              onNext={() => void goToStop(Math.min(stops.length - 1, stopIndex + 1))}
              onToggle={() => setPlaying((p) => !p)}
              onExit={exitJourney}
            />
          </>
        ) : (
          <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-3">
            {worldExperiences.length > 0 ? (
              <div className="panel pointer-events-auto max-w-full p-3">
                <p className="mb-2 text-[11px] uppercase tracking-[0.2em] text-cyan">{t("outsideSaudi")}</p>
                <ul className="flex max-w-[80vw] gap-2 overflow-x-auto pb-1">
                  {worldExperiences.map((e) => (
                    <li key={e.id} className="shrink-0">
                      <button type="button" onClick={() => setSelectedId(e.id)} className="rounded-full border border-line-strong px-3 py-1 text-xs text-silver hover:border-violet/60 hover:text-white">
                        {pickWithFallback(e.title, locale)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <span />
            )}
            <div className="pointer-events-auto flex flex-wrap gap-2">
              {stage === "globe" && (
                <button type="button" onClick={() => void enterSaudi()} disabled={busy} className={buttonClasses("glow", "lg")}>
                  <MapIcon className="h-4 w-4" aria-hidden />
                  {t("enterSaudi")}
                </button>
              )}
              {stops.length > 0 && (
                <button type="button" onClick={startJourney} className={buttonClasses("secondary", "lg")}>
                  <Play className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  {t("startJourney")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <Dialog open={Boolean(selected)} onClose={() => setSelectedId(null)} labelledBy="experience-panel-title" variant="sheet">
        {selected && (
          <div className="relative p-6 pb-10">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="absolute end-4 top-4 rounded-full border border-line-strong px-3 py-1 text-xs text-silver hover:text-white"
            >
              {tc("close")}
            </button>
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20 lg:hidden" aria-hidden />
            <ExperienceDetail experience={selected} locale={locale} compact headingId="experience-panel-title" />
            <Link href={`/experiences/${selected.slug}`} className={buttonClasses("primary", "md", "mt-8 w-full")}>
              {tc("viewDetails")}
            </Link>
            {siblings.length > 0 && (
              <div className="mt-8 border-t border-line pt-5">
                <p className="eyebrow mb-3">{t("experiencesHere")}</p>
                <ul className="space-y-2">
                  {siblings.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => setSelectedId(s.id)} className="text-start text-sm text-silver hover:text-white hover:underline">
                        {pickWithFallback(s.title, locale)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </section>
  );
}
