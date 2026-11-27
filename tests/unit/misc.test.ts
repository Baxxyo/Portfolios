import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";
import { clusterPoints } from "@/features/world/clustering";
import { createDemoToken, verifyDemoToken } from "@/lib/auth/demo-session";
import { isInSaudi, latLngToVector, vectorToLatLng } from "@/features/world/geo";

function keys(obj: unknown, prefix = ""): string[] {
  if (obj && typeof obj === "object") {
    return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

describe("translations", () => {
  it("English and Arabic have exactly the same keys", () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });
  it("no Arabic string is left empty", () => {
    const flat = (o: unknown): string[] => (typeof o === "string" ? [o] : Object.values(o as object).flatMap(flat));
    expect(flat(ar).filter((s) => !s.trim())).toEqual([]);
  });
});

describe("clustering", () => {
  it("groups nearby points and keeps distant ones apart", () => {
    const c = clusterPoints(
      [
        { x: 0, y: 0, item: "a" },
        { x: 5, y: 5, item: "b" },
        { x: 200, y: 200, item: "c" },
      ],
      30,
    );
    expect(c).toHaveLength(2);
    expect(c.find((x) => x.items.length === 2)?.items.sort()).toEqual(["a", "b"]);
  });
});

describe("demo session token", () => {
  it("verifies signed tokens and rejects tampering and expiry", () => {
    const t = createDemoToken("secret-123", 1_000_000);
    expect(verifyDemoToken(t, "secret-123", 1_000_500)).toBe(true);
    expect(verifyDemoToken(t, "other", 1_000_500)).toBe(false);
    expect(verifyDemoToken(t + "x", "secret-123", 1_000_500)).toBe(false);
    expect(verifyDemoToken(undefined, "secret-123")).toBe(false);
    expect(verifyDemoToken(t, "secret-123", 1_000_000 + 400 * 24 * 3600 * 1000)).toBe(false);
  });
});

describe("geography", () => {
  it("round-trips lat/lng through 3D vectors", () => {
    const [x, y, z] = latLngToVector(24.7, 46.7, 1);
    const back = vectorToLatLng(x, y, z);
    expect(back.lat).toBeCloseTo(24.7, 5);
    expect(back.lng).toBeCloseTo(46.7, 5);
  });
  it("knows what is inside Saudi Arabia", () => {
    expect(isInSaudi(24.7, 46.7)).toBe(true); // central Arabia
    expect(isInSaudi(30.0, 31.2)).toBe(false); // Nile delta
  });
});
