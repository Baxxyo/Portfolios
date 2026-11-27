import { z } from "zod";
import type { CustomData, CustomValue, ExperienceTypeField, Localized } from "@/lib/domain/types";
import { httpUrl, isoDate, msg, uuid } from "@/lib/validation/common";

/**
 * Builds a Zod schema for one custom field from its stored definition.
 * `mode: "draft"` relaxes `required` so incomplete drafts can be saved; "publish" enforces everything.
 */
export function fieldValueSchema(field: ExperienceTypeField, mode: "draft" | "publish"): z.ZodType<CustomValue> {
  const enforceRequired = mode === "publish" && field.required;
  const { min, max, pattern } = field.validation ?? {};

  const textRule = (s: z.ZodString) => {
    let out = s.trim();
    if (min != null) out = out.min(min, { error: msg.min });
    if (max != null) out = out.max(max, { error: msg.max });
    else out = out.max(field.kind === "textarea" ? 10000 : 1000, { error: msg.tooLong });
    if (pattern) {
      let re: RegExp | null = null;
      try {
        re = new RegExp(pattern);
      } catch {
        re = null;
      }
      if (re) {
        const r = re;
        out = out.refine((v) => v === "" || r.test(v), { error: msg.patternMismatch }) as unknown as z.ZodString;
      }
    }
    return out;
  };

  const emptyToNull = <T extends z.ZodType>(schema: T) =>
    z.preprocess((v) => (v === "" || v === undefined ? null : v), schema.nullable());

  let schema: z.ZodType<CustomValue>;
  switch (field.kind) {
    case "text":
    case "textarea": {
      if (field.localized) {
        const one = textRule(z.string());
        schema = z
          .preprocess((v) => v ?? null, z.object({ en: z.string().default(""), ar: z.string().default("") }).nullable())
          .transform((v) => v ?? { en: "", ar: "" })
          .pipe(z.object({ en: one.or(z.literal("")), ar: one.or(z.literal("")) }))
          .superRefine((v, ctx) => {
            if (!enforceRequired) return;
            if (!v.en.trim()) ctx.addIssue({ code: "custom", path: ["en"], message: msg.requiredEn });
            if (!v.ar.trim()) ctx.addIssue({ code: "custom", path: ["ar"], message: msg.requiredAr });
          }) as unknown as z.ZodType<CustomValue>;
      } else {
        const base = textRule(z.string());
        schema = (enforceRequired ? base.min(1, { error: msg.required }) : emptyToNull(base)) as z.ZodType<CustomValue>;
      }
      break;
    }
    case "number": {
      let n = z.coerce.number({ error: msg.invalidNumber }).refine(Number.isFinite, { error: msg.invalidNumber });
      if (min != null) n = n.refine((v) => v >= min, { error: msg.min });
      if (max != null) n = n.refine((v) => v <= max, { error: msg.max });
      schema = enforceRequired
        ? (z.preprocess((v) => (v === "" || v == null ? undefined : v), n) as z.ZodType<CustomValue>)
        : (emptyToNull(n) as z.ZodType<CustomValue>);
      break;
    }
    case "date":
      schema = (enforceRequired ? isoDate : emptyToNull(isoDate)) as z.ZodType<CustomValue>;
      break;
    case "url":
      schema = (enforceRequired ? httpUrl : emptyToNull(httpUrl)) as z.ZodType<CustomValue>;
      break;
    case "boolean":
      schema = z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v ?? false), z.boolean()) as z.ZodType<CustomValue>;
      break;
    case "select": {
      const allowed = field.options.map((o) => o.value);
      const s = z.string().refine((v) => allowed.includes(v), { error: msg.invalidOption });
      schema = (enforceRequired ? s : emptyToNull(s)) as z.ZodType<CustomValue>;
      break;
    }
    case "multiselect": {
      const allowed = field.options.map((o) => o.value);
      let arr = z.array(z.string().refine((v) => allowed.includes(v), { error: msg.invalidOption }));
      if (enforceRequired) arr = arr.min(1, { error: msg.required });
      schema = z.preprocess((v) => (v == null || v === "" ? [] : v), arr) as z.ZodType<CustomValue>;
      break;
    }
    case "file": {
      schema = (enforceRequired ? uuid : emptyToNull(uuid)) as z.ZodType<CustomValue>;
      break;
    }
  }
  return schema;
}

export type CustomDataResult = { ok: true; data: CustomData } | { ok: false; errors: Record<string, string> };

/**
 * Validates arbitrary submitted values against a type's field definitions.
 * Unknown keys are dropped so stale values from a previously selected type are never stored.
 */
export function validateCustomData(
  fields: ExperienceTypeField[],
  input: unknown,
  mode: "draft" | "publish",
): CustomDataResult {
  const source = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const data: CustomData = {};
  const errors: Record<string, string> = {};
  for (const field of [...fields].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const result = fieldValueSchema(field, mode).safeParse(source[field.key]);
    if (result.success) {
      data[field.key] = result.data ?? null;
    } else {
      const issue = result.error.issues[0];
      const sub = issue?.path.length ? `.${issue.path.map(String).join(".")}` : "";
      errors[`${field.key}${sub}`] = issue?.message ?? msg.required;
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data };
}

export function isEmptyCustomValue(value: CustomValue | undefined): boolean {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    const l = value as Localized;
    return !l.en?.trim() && !l.ar?.trim();
  }
  return false;
}
