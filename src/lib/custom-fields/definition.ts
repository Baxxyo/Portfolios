import { z } from "zod";
import { FIELD_KINDS } from "@/lib/domain/types";
import { localized, msg } from "@/lib/validation/common";

export const FIELD_KEY_RE = /^[a-z][a-z0-9_]{0,47}$/;

const optionSchema = z.object({
  value: z.string().trim().min(1, { error: msg.required }).max(60, { error: msg.tooLong }).regex(/^[a-z0-9_-]+$/i, { error: msg.invalidKey }),
  label: localized(120),
});

const nullableNumber = z
  .union([z.number(), z.nan(), z.null(), z.undefined(), z.literal("")])
  .transform((v) => (typeof v === "number" && !Number.isNaN(v) ? v : null));

export const fieldDefinitionSchema = z
  .object({
    id: z.string().optional(),
    key: z.string().trim().regex(FIELD_KEY_RE, { error: msg.invalidKey }),
    label: localized(120).refine((l) => l.en.length > 0 && l.ar.length > 0, { error: msg.required }),
    help: localized(300),
    kind: z.enum(FIELD_KINDS),
    required: z.boolean().default(false),
    localized: z.boolean().default(false),
    options: z.array(optionSchema).max(100).default([]),
    validation: z
      .object({
        min: nullableNumber.optional(),
        max: nullableNumber.optional(),
        pattern: z.string().max(300).nullable().optional(),
      })
      .default({}),
    sortOrder: z.number().int().default(0),
    showPublicly: z.boolean().default(true),
  })
  .superRefine((f, ctx) => {
    if ((f.kind === "select" || f.kind === "multiselect") && f.options.length === 0) {
      ctx.addIssue({ code: "custom", path: ["options"], message: msg.optionsRequired });
    }
    const values = f.options.map((o) => o.value);
    if (new Set(values).size !== values.length) {
      ctx.addIssue({ code: "custom", path: ["options"], message: msg.duplicateKey });
    }
    if (f.validation.pattern) {
      try {
        new RegExp(f.validation.pattern);
      } catch {
        ctx.addIssue({ code: "custom", path: ["validation", "pattern"], message: msg.invalidPattern });
      }
    }
    const { min, max } = f.validation;
    if (min != null && max != null && min > max) {
      ctx.addIssue({ code: "custom", path: ["validation", "max"], message: msg.min });
    }
  });

export type FieldDefinitionInput = z.input<typeof fieldDefinitionSchema>;
export type FieldDefinitionParsed = z.output<typeof fieldDefinitionSchema>;

export const fieldListSchema = z.array(fieldDefinitionSchema).max(60).superRefine((fields, ctx) => {
  const seen = new Set<string>();
  fields.forEach((f, i) => {
    if (seen.has(f.key)) ctx.addIssue({ code: "custom", path: [i, "key"], message: msg.duplicateKey });
    seen.add(f.key);
  });
});
