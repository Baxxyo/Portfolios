"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { geoEquirectangular, geoGraticule10, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import landTopo from "world-atlas/land-110m.json";
import { MAP_H, MAP_W, SAUDI, invertSaudi, projectSaudi, saudiPath } from "@/features/world/geo";
import { cn } from "@/lib/cn";

const WORLD_W = 1000;
const WORLD_H = 500;
const worldProjection = geoEquirectangular().fitSize([WORLD_W, WORLD_H], { type: "Sphere" } as GeoPermissibleObjects);
const worldPath = geoPath(worldProjection);

/**
 * Click-to-place coordinate picker (manual fallback when geocoding is not configured).
 * It only records the point the admin clicks; it never suggests or invents a location.
 */
export function LocationPicker({ lat, lng, onPick }: { lat: number | null; lng: number | null; onPick: (lat: number, lng: number) => void }) {
  const t = useTranslations("admin.locations");
  const [view, setView] = useState<"saudi" | "world">("saudi");
  const land = useMemo(() => {
    const topo = landTopo as unknown as Topology<{ land: GeometryCollection }>;
    return worldPath(feature(topo, topo.objects.land) as unknown as GeoPermissibleObjects) ?? "";
  }, []);
  const saudi = useMemo(() => saudiPath(SAUDI as unknown as GeoPermissibleObjects) ?? "", []);
  const grat = useMemo(() => worldPath(geoGraticule10()) ?? "", []);

  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const p = pt.matrixTransform(ctm.inverse());
    const ll = view === "saudi" ? invertSaudi(p.x, p.y) : (() => {
      const r = worldProjection.invert?.([p.x, p.y]);
      return r ? { lng: r[0], lat: r[1] } : null;
    })();
    if (ll && Math.abs(ll.lat) <= 90 && Math.abs(ll.lng) <= 180) onPick(Math.round(ll.lat * 1e5) / 1e5, Math.round(ll.lng * 1e5) / 1e5);
  };

  const marker = lat != null && lng != null ? (view === "saudi" ? projectSaudi(lat, lng) : worldProjection([lng, lat])) : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="admin-label mb-0">{t("pickerTitle")}</p>
        <div role="tablist" className="flex gap-1 rounded-lg border border-line p-0.5 text-xs">
          {(["saudi", "world"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn("rounded-md px-2.5 py-1", view === v ? "bg-violet/20 text-white" : "text-mist")}>
              {v === "saudi" ? t("pickerSaudi") : t("pickerWorld")}
            </button>
          ))}
        </div>
      </div>
      <svg
        viewBox={view === "saudi" ? `0 0 ${MAP_W} ${MAP_H}` : `0 0 ${WORLD_W} ${WORLD_H}`}
        className="w-full cursor-crosshair rounded-lg border border-line bg-midnight"
        onClick={onClick}
        role="img"
        aria-label={t("pickerHelp")}
      >
        {view === "saudi" ? (
          <path d={saudi} fill="#171d32" stroke="#29D9E8" strokeWidth={1.5} />
        ) : (
          <>
            <path d={grat} fill="none" stroke="rgb(217 224 241 / 0.08)" />
            <path d={land} fill="#171d32" stroke="rgb(217 224 241 / 0.25)" strokeWidth={0.6} />
          </>
        )}
        {marker && (
          <g transform={`translate(${marker[0]} ${marker[1]})`}>
            <circle r={view === "saudi" ? 14 : 8} fill="rgb(118 87 232 / 0.35)" />
            <circle r={view === "saudi" ? 5 : 3} fill="#29D9E8" stroke="white" strokeWidth={1.5} />
          </g>
        )}
      </svg>
      <p className="admin-help">{t("pickerHelp")}</p>
    </div>
  );
}
