"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { geoGraticule10, type GeoPermissibleObjects } from "d3-geo";
import { MAP_H, MAP_W, NEIGHBOURS, SAUDI, projectSaudi, saudiPath } from "./geo";
import { clusterPoints } from "./clustering";
import { cn } from "@/lib/cn";

export type MapPin = { id: string; lat: number; lng: number; label: string; place: string; active?: boolean };
export type SaudiMapHandle = { focusOn: (lat: number, lng: number, zoom?: number) => void; reset: () => void; zoomBy: (f: number) => void };

type View = { k: number; x: number; y: number };
const MIN_K = 1;
const MAX_K = 8;
const CLUSTER_RADIUS = 34;

/**
 * Minimal dark Saudi Arabia map. Pins are real HTML buttons (keyboard + screen-reader accessible) positioned over
 * an SVG; nearby pins are clustered in screen space and split apart as the visitor zooms in.
 */
export const SaudiMap = forwardRef<SaudiMapHandle, {
  pins: MapPin[];
  onSelect: (id: string) => void;
  reducedMotion: boolean;
  label: string;
  clusterLabel: (count: number, place: string) => string;
  interactive?: boolean;
}>(function SaudiMap({ pins, onSelect, reducedMotion, label, clusterLabel, interactive = true }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // viewBox -> pixels (letterboxed "meet" fit)
  const fit = useMemo(() => {
    const s = size.w && size.h ? Math.min(size.w / MAP_W, size.h / MAP_H) : 1;
    return { s, ox: (size.w - MAP_W * s) / 2, oy: (size.h - MAP_H * s) / 2 };
  }, [size]);

  const clampView = useCallback((v: View): View => {
    const k = Math.min(MAX_K, Math.max(MIN_K, v.k));
    const limitX = (MAP_W * (k - 1)) / 1 + 200;
    const limitY = (MAP_H * (k - 1)) / 1 + 200;
    return { k, x: Math.min(200, Math.max(-limitX, v.x)), y: Math.min(200, Math.max(-limitY, v.y)) };
  }, []);

  const animateTo = useCallback(
    (target: View) => {
      const next = clampView(target);
      if (reducedMotion) {
        setView(next);
        return;
      }
      const proxy = { ...viewRef.current };
      gsap.to(proxy, {
        ...next,
        duration: 1.2,
        ease: "power3.inOut",
        onUpdate: () => setView({ k: proxy.k, x: proxy.x, y: proxy.y }),
      });
    },
    [clampView, reducedMotion],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusOn(lat, lng, zoom = 2.6) {
        const p = projectSaudi(lat, lng);
        if (!p) return;
        animateTo({ k: zoom, x: MAP_W / 2 - p[0] * zoom, y: MAP_H / 2 - p[1] * zoom });
      },
      reset() {
        animateTo({ k: 1, x: 0, y: 0 });
      },
      zoomBy(f) {
        const v = viewRef.current;
        const k = Math.min(MAX_K, Math.max(MIN_K, v.k * f));
        const cx = MAP_W / 2;
        const cy = MAP_H / 2;
        animateTo({ k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k });
      },
    }),
    [animateTo],
  );

  // Pointer pan + pinch zoom + wheel zoom ---------------------------------------
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; view: View; mid: { x: number; y: number } } | null>(null);
  const toViewBox = (clientX: number, clientY: number) => {
    const rect = box.current!.getBoundingClientRect();
    return { x: (clientX - rect.left - fit.ox) / fit.s, y: (clientY - rect.top - fit.oy) / fit.s };
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive || (e.target as HTMLElement).closest("button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = null;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      const dx = (cur.x - prev.x) / fit.s;
      const dy = (cur.y - prev.y) / fit.s;
      setView((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = toViewBox((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
      if (!gesture.current) gesture.current = { dist, view: viewRef.current, mid };
      const g = gesture.current;
      const k = Math.min(MAX_K, Math.max(MIN_K, g.view.k * (dist / g.dist)));
      setView(clampView({ k, x: g.mid.x - ((g.mid.x - g.view.x) / g.view.k) * k, y: g.mid.y - ((g.mid.y - g.view.y) / g.view.k) * k }));
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
  };
  useEffect(() => {
    const el = box.current;
    if (!el || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const m = { x: (e.clientX - rect.left - fit.ox) / fit.s, y: (e.clientY - rect.top - fit.oy) / fit.s };
      setView((v) => {
        const k = Math.min(MAX_K, Math.max(MIN_K, v.k * Math.exp(-e.deltaY * 0.0015)));
        return clampView({ k, x: m.x - ((m.x - v.x) / v.k) * k, y: m.y - ((m.y - v.y) / v.k) * k });
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [fit, clampView, interactive]);

  // Static paths (projected once) -----------------------------------------------
  const paths = useMemo(
    () => ({
      saudi: saudiPath(SAUDI as unknown as GeoPermissibleObjects) ?? "",
      neighbours: NEIGHBOURS.features.map((f) => saudiPath(f as unknown as GeoPermissibleObjects) ?? ""),
      graticule: saudiPath(geoGraticule10()) ?? "",
    }),
    [],
  );

  // Pins in pixel space, clustered ------------------------------------------------
  const clusters = useMemo(() => {
    if (!size.w) return [];
    const pts = pins
      .map((p) => {
        const xy = projectSaudi(p.lat, p.lng);
        if (!xy) return null;
        return { x: fit.ox + fit.s * (xy[0] * view.k + view.x), y: fit.oy + fit.s * (xy[1] * view.k + view.y), item: p };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
    return clusterPoints(pts, CLUSTER_RADIUS);
  }, [pins, fit, view, size.w]);

  const strokeScale = 1 / view.k;

  return (
    <div
      ref={box}
      className={cn("relative h-full w-full touch-none select-none overflow-hidden", interactive && "cursor-grab active:cursor-grabbing")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      role="region"
      aria-label={label}
    >
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 h-full w-full overflow-visible [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_85%)]" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <defs>
          <linearGradient id="saudi-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1f2742" />
            <stop offset="100%" stopColor="#111629" />
          </linearGradient>
          <filter id="saudi-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id="saudi-dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="rgb(217 224 241 / 0.10)" />
          </pattern>
        </defs>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <path d={paths.graticule} fill="none" stroke="rgb(217 224 241 / 0.05)" strokeWidth={strokeScale} />
          {paths.neighbours.map((d, i) => (
            <path key={i} d={d} fill="rgb(23 29 50 / 0.45)" stroke="rgb(217 224 241 / 0.12)" strokeWidth={0.8 * strokeScale} />
          ))}
          <path d={paths.saudi} fill="url(#saudi-fill)" stroke="none" />
          <path d={paths.saudi} fill="url(#saudi-dots)" stroke="none" />
          <path d={paths.saudi} fill="none" stroke="#29D9E8" strokeOpacity={0.85} strokeWidth={1.6 * strokeScale} filter="url(#saudi-glow)" />
        </g>
      </svg>

      {clusters.map((c) => {
        const first = c.items[0];
        const isCluster = c.items.length > 1;
        const active = c.items.some((p) => p.active);
        return (
          <button
            key={c.items.map((p) => p.id).join("|")}
            type="button"
            className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full p-2 focus-visible:outline-2"
            style={{ left: c.x, top: c.y }}
            aria-label={isCluster ? clusterLabel(c.items.length, first.place) : `${first.label}, ${first.place}`}
            onClick={() => {
              if (isCluster) {
                const v = viewRef.current;
                const target = { lat: c.items.reduce((s, p) => s + p.lat, 0) / c.items.length, lng: c.items.reduce((s, p) => s + p.lng, 0) / c.items.length };
                const xy = projectSaudi(target.lat, target.lng);
                const spread = Math.max(...c.items.map((p) => Math.abs(p.lat - target.lat) + Math.abs(p.lng - target.lng)));
                if (xy && v.k < MAX_K && spread > 0.0005) {
                  const k = Math.min(MAX_K, v.k * 2.2);
                  animateTo({ k, x: MAP_W / 2 - xy[0] * k, y: MAP_H / 2 - xy[1] * k });
                  return;
                }
              }
              onSelect(first.id); // identical coordinates: open the first; the panel lists the rest
            }}
          >
            {isCluster ? (
              <span className="relative grid h-9 w-9 place-items-center rounded-full border border-cyan/60 bg-midnight/85 text-xs font-semibold text-white shadow-glow-cyan transition group-hover:scale-110">
                {c.items.length}
              </span>
            ) : (
              <span className="relative grid h-5 w-5 place-items-center">
                <span className={cn("absolute inset-0 rounded-full", active ? "bg-cyan/40" : "bg-violet/40", !reducedMotion && "animate-pulse-ring")} />
                <span className={cn("relative h-3 w-3 rounded-full border-2 border-white/90 transition group-hover:scale-125", active ? "bg-cyan" : "bg-violet")} />
                <span className="pointer-events-none absolute start-6 top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-line-strong bg-midnight/90 px-2 py-1 text-xs text-white group-hover:block group-focus-visible:block">
                  {first.label}
                </span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
});
