import { describe, expect, it } from "vitest";
import { fieldDefinitionSchema, fieldListSchema } from "@/lib/custom-fields/definition";
import { isEmptyCustomValue, validateCustomData } from "@/lib/custom-fields/values";
import type { ExperienceTypeField, FieldKind } from "@/lib/domain/types";

const L = (en: string, ar = en) => ({ en, ar });
const field = (key: string, kind: FieldKind, extra: Partial<ExperienceTypeField> = {}): ExperienceTypeField => ({
  id: key, typeId: "t", key, label: L(key), help: L(""), kind, required: false, localized: false, options: [],
  validation: {}, sortOrder: 0, showPublicly: true, ...extra,
});

describe("field definitions", () => {
  it("validates keys, options and patterns", () => {
    const base = { key: "team_size", label: L("Team size"), help: L(""), kind: "number" };
    expect(fieldDefinitionSchema.safeParse(base).success).toBe(true);
    expect(fieldDefinitionSchema.safeParse({ ...base, key: "Team Size" }).success).toBe(false);
    expect(fieldDefinitionSchema.safeParse({ ...base, kind: "select" }).success).toBe(false);
    expect(fieldDefinitionSchema.safeParse({ ...base, kind: "text", validation: { pattern: "(" } }).success).toBe(false);
    expect(fieldDefinitionSchema.safeParse({ ...base, validation: { min: 5, max: 1 } }).success).toBe(false);
    expect(fieldDefinitionSchema.safeParse({ ...base, label: L("Only English", "") }).success).toBe(false);
  });
  it("rejects duplicate keys in a type", () => {
    const f = { key: "a", label: L("A"), help: L(""), kind: "text" };
    expect(fieldListSchema.safeParse([f, f]).success).toBe(false);
  });
});

describe("custom values", () => {
  const fields = [
    field("rank", "number", { required: true, validation: { min: 1, max: 10 } }),
    field("site", "url"),
    field("level", "select", { required: true, options: [{ value: "intl", label: L("International") }] }),
    field("tags", "multiselect", { options: [{ value: "a", label: L("A") }] }),
    field("notes", "textarea", { localized: true, required: true }),
    field("done", "boolean"),
  ];

  it("lets drafts skip required fields but still checks formats", () => {
    const r = validateCustomData(fields, { site: "not a url" }, "draft");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors)).toEqual(["site"]);
    expect(validateCustomData(fields, {}, "draft").ok).toBe(true);
  });

  it("enforces required fields, ranges and options on publish", () => {
    const r = validateCustomData(fields, { rank: 11, level: "local", notes: { en: "x", ar: "" } }, "publish");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["level", "notes.ar", "rank"]);
  });

  it("normalizes valid data and drops unknown keys", () => {
    const r = validateCustomData(
      fields,
      { rank: "3", level: "intl", tags: ["a"], notes: { en: "Hi", ar: "مرحبا" }, done: "true", stale: "x" },
      "publish",
    );
    expect(r).toEqual({
      ok: true,
      data: { rank: 3, site: null, level: "intl", tags: ["a"], notes: { en: "Hi", ar: "مرحبا" }, done: true },
    });
  });

  it("detects empty values", () => {
    expect(isEmptyCustomValue(null)).toBe(true);
    expect(isEmptyCustomValue(" ")).toBe(true);
    expect(isEmptyCustomValue([])).toBe(true);
    expect(isEmptyCustomValue({ en: "", ar: "" })).toBe(true);
    expect(isEmptyCustomValue(false)).toBe(false);
    expect(isEmptyCustomValue(0)).toBe(false);
  });
});
