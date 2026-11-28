import { z } from "zod";

/** Validation messages are i18n keys under `validation.*` so both the client and the server can localize them. */
export const msg = {
  required: "required",
  requiredEn: "requiredEn",
  requiredAr: "requiredAr",
  tooLong: "tooLong",
  invalidSlug: "invalidSlug",
  invalidUrl: "invalidUrl",
  invalidDate: "invalidDate",
  invalidNumber: "invalidNumber",
  invalidEmail: "invalidEmail",
  dateOrder: "dateOrder",
  latitude: "latitude",
  longitude: "longitude",
  coordinatesPair: "coordinatesPair",
  invalidKey: "invalidKey",
  duplicateKey: "duplicateKey",
  optionsRequired: "optionsRequired",
  invalidOption: "invalidOption",
  invalidPattern: "invalidPattern",
  patternMismatch: "patternMismatch",
  min: "min",
  max: "max",
  invalidId: "invalidId",
} as const;

export const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, { error: msg.invalidId });

const text = (max: number) => z.string().trim().max(max, { error: msg.tooLong });

/** Bilingual value; both languages optional. */
export const localized = (max = 400) =>
  z.object({ en: text(max).default(""), ar: text(max).default("") }).default({ en: "", ar: "" });

/** Bilingual value where both languages are required (used by publish readiness checks and simple forms). */
export const localizedRequired = (max = 400) =>
  z.object({
    en: text(max).min(1, { error: msg.requiredEn }),
    ar: text(max).min(1, { error: msg.requiredAr }),
  });

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { error: msg.required })
  .max(120, { error: msg.tooLong })
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { error: msg.invalidSlug });

export const httpUrl = z
  .string()
  .trim()
  .max(2000, { error: msg.tooLong })
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, { error: msg.invalidUrl });

export const optionalUrl = z.union([z.literal(""), httpUrl]).transform((v) => (v === "" ? null : v)).nullable();

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: msg.invalidDate }).refine((v) => !Number.isNaN(Date.parse(v)), {
  error: msg.invalidDate,
});

export const optionalDate = z
  .union([z.literal(""), isoDate])
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export type FieldErrors = Record<string, string>;

/** Flattens a ZodError into `{ "path.to.field": "messageKey" }` (first message per path). */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** A URL slug from the English text, or `<prefix>-<random>` when there is none (e.g. an Arabic-only name). */
export function autoSlug(english: string | undefined, prefix: string): string {
  return slugify(english ?? "") || `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}
