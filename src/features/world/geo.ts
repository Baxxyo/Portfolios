import { geoContains, geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import saudiJson from "@/data/geo/saudi.json";
import neighboursJson from "@/data/geo/neighbours.json";

export const SAUDI = saudiJson as unknown as FeatureCollection<Geometry>;
export const NEIGHBOURS = neighboursJson as unknown as FeatureCollection<Geometry>;
export const SAUDI_FEATURE = SAUDI.features[0] as Feature<Geometry>;
/** Visual centre used for camera framing (not an experience coordinate). */
export const SAUDI_VIEW_CENTER = { lat: 23.9, lng: 45.0 };

export const MAP_W = 1000;
export const MAP_H = 800;

export const saudiProjection = geoMercator().fitExtent(
  [
    [60, 60],
    [MAP_W - 60, MAP_H - 60],
  ],
  SAUDI as unknown as GeoPermissibleObjects,
);
export const saudiPath = geoPath(saudiProjection);

export function isInSaudi(lat: number, lng: number): boolean {
  return geoContains(SAUDI_FEATURE as unknown as GeoPermissibleObjects, [lng, lat]);
}

export function projectSaudi(lat: number, lng: number): [number, number] | null {
  return saudiProjection([lng, lat]);
}

export function invertSaudi(x: number, y: number): { lat: number; lng: number } | null {
  const r = saudiProjection.invert?.([x, y]);
  return r ? { lng: r[0], lat: r[1] } : null;
}

/** Converts geographic coordinates to a point on a sphere matching three.js SphereGeometry UV mapping. */
export function latLngToVector(lat: number, lng: number, radius = 1): [number, number, number] {
  const phi = ((lng + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  return [-radius * Math.cos(phi) * Math.sin(theta), radius * Math.cos(theta), radius * Math.sin(phi) * Math.sin(theta)];
}

export function vectorToLatLng(x: number, y: number, z: number): { lat: number; lng: number } {
  const r = Math.hypot(x, y, z) || 1;
  const theta = Math.acos(Math.max(-1, Math.min(1, y / r)));
  const phi = Math.atan2(z, -x);
  let lng = (phi * 180) / Math.PI - 180;
  if (lng < -180) lng += 360;
  return { lat: 90 - (theta * 180) / Math.PI, lng };
}

/** Saudi outline rings as arrays of [lng, lat] for drawing on the globe. */
export function saudiRings(): [number, number][][] {
  const g = SAUDI_FEATURE.geometry;
  if (g.type === "Polygon") return g.coordinates as [number, number][][];
  if (g.type === "MultiPolygon") return (g.coordinates as [number, number][][][]).flat();
  return [];
}
