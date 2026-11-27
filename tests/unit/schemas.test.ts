import { describe, expect, it } from "vitest";
import { experienceInputSchema, locationInputSchema, settingsInputSchema } from "@/lib/validation/entities";
import { slugify } from "@/lib/validation/common";

const typeId = "5b7a3c1e-2f4d-4a8b-9c6e-1d2f3a4b5c6d";

describe("entity schemas", () => {
  it("accepts a minimal draft experience", () => {
    const r = experienceInputSchema.safeParse({ slug: "my-draft", typeId, title: { en: "Draft" } });
    expect(r.success).toBe(true);
  });
  it("rejects bad slugs, end before start, and non-http links", () => {
    expect(experienceInputSchema.safeParse({ slug: "Bad Slug", typeId, title: { en: "x" } }).success).toBe(false);
    expect(
      experienceInputSchema.safeParse({ slug: "a", typeId, title: { en: "x" }, startDate: "2025-02-01", endDate: "2025-01-01" }).success,
    ).toBe(false);
    expect(
      experienceInputSchema.safeParse({
        slug: "a", typeId, title: { en: "x" }, externalLinks: [{ label: { en: "x" }, url: "javascript:alert(1)" }],
      }).success,
    ).toBe(false);
  });
  it("requires coordinates as a valid pair", () => {
    const base = { slug: "p", name: { en: "P", ar: "ب" } };
    expect(locationInputSchema.safeParse({ ...base, latitude: 24.7 }).success).toBe(false);
    expect(locationInputSchema.safeParse({ ...base, latitude: 91, longitude: 0 }).success).toBe(false);
    expect(locationInputSchema.parse({ ...base, latitude: "24.71355", longitude: "46.67529" })).toMatchObject({
      latitude: 24.71355,
      longitude: 46.67529,
    });
    expect(locationInputSchema.parse(base)).toMatchObject({ latitude: null, longitude: null });
  });
  it("validates the contact email", () => {
    expect(settingsInputSchema.safeParse({ contactEmail: "nope" }).success).toBe(false);
  });
  it("slugifies titles", () => {
    expect(slugify("  Hello, World! 2025 ")).toBe("hello-world-2025");
    expect(slugify("")).toBe("");
  });
});
