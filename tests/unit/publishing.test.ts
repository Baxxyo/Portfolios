import { describe, expect, it } from "vitest";
import { availableActions, experienceReadiness, nextStatus, achievementReadiness } from "@/lib/publishing";
import type { Experience, ExperienceType, Location } from "@/lib/domain/types";

const L = (en: string, ar: string) => ({ en, ar });
const now = new Date().toISOString();

const type: ExperienceType = {
  id: "t1", slug: "competition", name: L("Competition", "مسابقة"), description: L("", ""), icon: null, color: null,
  visualStyle: "event", isActive: true, sortOrder: 0, createdAt: now, updatedAt: now,
  fields: [{
    id: "f1", typeId: "t1", key: "rank", label: L("Rank", "المركز"), help: L("", ""), kind: "number",
    required: true, localized: false, options: [], validation: { min: 1 }, sortOrder: 0, showPublicly: true,
  }],
};
const location: Location = {
  id: "l1", slug: "place", name: L("Place", "مكان"), city: L("", ""), country: L("", ""), description: L("", ""),
  latitude: 24.7, longitude: 46.7, createdAt: now, updatedAt: now,
};
const complete: Pick<Experience, "title" | "summary" | "description" | "slug" | "showOnMap" | "locationId" | "customData" | "startDate"> = {
  slug: "x", title: L("T", "ع"), summary: L("S", "م"), description: L("D", "و"), showOnMap: true, locationId: "l1",
  customData: { rank: 2 }, startDate: null,
};

describe("status transitions", () => {
  it("follows draft → review → published, never skips from archived", () => {
    expect(nextStatus("draft", "submit")).toBe("review");
    expect(nextStatus("review", "publish")).toBe("published");
    expect(nextStatus("draft", "publish")).toBe("published");
    expect(nextStatus("published", "unpublish")).toBe("draft");
    expect(nextStatus("archived", "publish")).toBeNull();
    expect(nextStatus("archived", "restore")).toBe("draft");
    expect(nextStatus("published", "submit")).toBeNull();
  });
  it("lists actions per status", () => {
    expect(availableActions("archived")).toEqual(["restore"]);
    expect(availableActions("draft")).toEqual(expect.arrayContaining(["submit", "publish", "archive"]));
  });
});

describe("experience readiness", () => {
  it("accepts a complete experience", () => {
    expect(experienceReadiness(complete, type, location)).toEqual([]);
  });
  it("requires both languages and the type's required custom fields", () => {
    const problems = experienceReadiness({ ...complete, title: L("T", ""), customData: {} }, type, location);
    expect(problems.map((p) => p.code)).toEqual(expect.arrayContaining(["title", "customField"]));
  });
  it("requires coordinates when shown on the map", () => {
    const noCoords = { ...location, latitude: null, longitude: null };
    expect(experienceReadiness(complete, type, noCoords).map((p) => p.code)).toContain("locationCoordinates");
    expect(experienceReadiness(complete, type, null).map((p) => p.code)).toContain("locationRequired");
    expect(experienceReadiness({ ...complete, showOnMap: false }, type, null)).toEqual([]);
  });
  it("blocks inactive types", () => {
    expect(experienceReadiness(complete, { ...type, isActive: false }, location).map((p) => p.code)).toContain("typeInactive");
  });
  it("checks achievements", () => {
    expect(achievementReadiness({ slug: "", title: L("", ""), description: L("", ""), issuer: L("", "") })).toHaveLength(4);
  });
});
