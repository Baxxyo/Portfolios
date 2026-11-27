"use server";

import { z } from "zod";
import { locationInputSchema } from "@/lib/validation/entities";
import { revalidatePublicContent } from "@/lib/revalidate";
import { isGeocodingConfigured } from "@/lib/env";
import { adminAction, idSchema, parseOrThrow } from "./result";

export async function saveLocation(id: string | null, values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(locationInputSchema, values);
    const saved = id ? await repo.updateLocation(parseOrThrow(idSchema, id), input) : await repo.createLocation(input);
    await repo.addAudit({ entity: "location", entityId: saved.id, action: id ? "update" : "create", summary: saved.slug, snapshot: saved });
    revalidatePublicContent();
    return { id: saved.id, name: saved.name, latitude: saved.latitude, longitude: saved.longitude };
  });
}

export async function deleteLocation(id: string) {
  return adminAction(async ({ repo }) => {
    await repo.deleteLocation(parseOrThrow(idSchema, id));
    await repo.addAudit({ entity: "location", entityId: id, action: "delete", summary: "" });
    revalidatePublicContent();
    return undefined;
  });
}

export type GeocodeResult = { label: string; latitude: number; longitude: number };

/** Optional Mapbox geocoding. The token stays on the server; results are suggestions the admin must confirm. */
export async function geocodeLocation(query: string) {
  return adminAction(async (): Promise<GeocodeResult[]> => {
    const q = parseOrThrow(z.string().trim().min(2).max(200), query);
    if (!isGeocodingConfigured()) return [];
    const url = new URL(`https://api.mapbox.com/search/geocode/v6/forward`);
    url.searchParams.set("q", q);
    url.searchParams.set("limit", "5");
    url.searchParams.set("access_token", process.env.MAPBOX_ACCESS_TOKEN!.trim());
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return [];
    const body = (await res.json()) as {
      features?: { properties?: { full_address?: string; name?: string }; geometry?: { coordinates?: [number, number] } }[];
    };
    return (body.features ?? [])
      .filter((f) => f.geometry?.coordinates)
      .map((f) => ({
        label: f.properties?.full_address ?? f.properties?.name ?? q,
        longitude: f.geometry!.coordinates![0],
        latitude: f.geometry!.coordinates![1],
      }));
  });
}
