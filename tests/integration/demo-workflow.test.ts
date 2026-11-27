import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DemoRepository } from "@/lib/data/demo-repo";
import { experienceInputSchema, experienceTypeInputSchema, locationInputSchema } from "@/lib/validation/entities";
import { experienceReadiness, nextStatus } from "@/lib/publishing";
import { validateCustomData } from "@/lib/custom-fields/values";

let dir: string;
let repo: DemoRepository;

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "badryah-demo-"));
  repo = new DemoRepository(dir, false);
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("demo repository: content workflow", () => {
  it("starts with nothing public", async () => {
    expect(await repo.listExperiences("public")).toEqual([]);
    const admin = await repo.listExperiences("admin");
    expect(admin.length).toBeGreaterThan(0);
    expect(admin.every((e) => e.isSample && e.status === "draft")).toBe(true);
  });

  it("creates a type with a custom field, publishes an experience, and archives it", async () => {
    const type = await repo.createType(
      experienceTypeInputSchema.parse({
        slug: "test-hackathon",
        name: { en: "Test hackathon", ar: "هاكاثون تجريبي" },
        fields: [{ key: "team_size", label: { en: "Team size", ar: "حجم الفريق" }, help: {}, kind: "number", required: true }],
      }),
    );
    expect(type.fields.map((f) => f.key)).toEqual(["team_size"]);

    const location = await repo.createLocation(
      locationInputSchema.parse({ slug: "test-place", name: { en: "Test place", ar: "مكان تجريبي" }, latitude: 21.5, longitude: 39.2 }),
    );

    const custom = validateCustomData(type.fields, { team_size: "4" }, "draft");
    expect(custom.ok).toBe(true);
    const input = experienceInputSchema.parse({
      slug: "test-entry",
      typeId: type.id,
      locationId: location.id,
      title: { en: "Test entry", ar: "إدخال تجريبي" },
      summary: { en: "Summary", ar: "ملخص" },
      description: { en: "Description", ar: "وصف" },
      customData: custom.ok ? custom.data : {},
    });
    const draft = await repo.createExperience(input);
    expect(draft.status).toBe("draft");
    expect((await repo.listExperiences("public")).map((e) => e.slug)).not.toContain("test-entry");

    // Saving never publishes.
    const saved = await repo.updateExperience(draft.id, { ...input, title: { en: "Test entry v2", ar: "إدخال تجريبي ٢" } });
    expect(saved.status).toBe("draft");

    expect(experienceReadiness(saved, type, location)).toEqual([]);
    const published = await repo.setExperienceStatus(draft.id, nextStatus("draft", "publish")!);
    expect(published.publishedAt).not.toBeNull();
    const pub = await repo.listExperiences("public");
    expect(pub.map((e) => e.slug)).toContain("test-entry");
    expect((await repo.listLocations("public")).map((l) => l.id)).toContain(location.id);

    await repo.setExperienceStatus(draft.id, nextStatus("published", "archive")!);
    expect((await repo.listExperiences("public")).map((e) => e.slug)).not.toContain("test-entry");
    expect((await repo.listLocations("public")).map((l) => l.id)).not.toContain(location.id);
  });

  it("refuses to delete a type that is in use and rejects duplicate slugs", async () => {
    const type = (await repo.listTypes("admin")).find((t) => t.slug === "test-hackathon")!;
    await expect(repo.deleteType(type.id)).rejects.toMatchObject({ code: "inUse" });
    await expect(
      repo.createLocation(locationInputSchema.parse({ slug: "test-place", name: { en: "Again", ar: "مجددا" } })),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("persists to disk", async () => {
    const again = new DemoRepository(dir, false);
    expect((await again.listExperiences("admin")).some((e) => e.slug === "test-entry")).toBe(true);
  });
});
