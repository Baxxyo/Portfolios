import { z } from "zod";
import { JOURNEY_THEMES, VISUAL_STYLES } from "@/lib/domain/types";
import { fieldListSchema } from "@/lib/custom-fields/definition";
import { httpUrl, isoDate, localized, localizedRequired, msg, optionalDate, optionalUrl, slug, uuid } from "./common";

const nullableUuid = z
  .union([uuid, z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));
const uuidList = z.array(uuid).max(200).default([]);

export const externalLinkSchema = z.object({
  label: localized(120),
  url: httpUrl,
});

/** Draft-level validation: structure and formats. Publication adds completeness rules (src/lib/publishing.ts). */
export const experienceInputSchema = z
  .object({
    slug,
    typeId: uuid,
    locationId: nullableUuid,
    title: localized(200).refine((v) => v.en.length > 0 || v.ar.length > 0, { error: msg.required }),
    summary: localized(500),
    description: localized(20000),
    role: localized(200),
    organization: localized(200),
    contributions: localized(8000),
    startDate: optionalDate,
    endDate: optionalDate,
    isCurrent: z.boolean().default(false),
    customData: z.record(z.string(), z.unknown()).default({}),
    externalLinks: z.array(externalLinkSchema).max(20).default([]),
    showOnMap: z.boolean().default(true),
    featured: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(-10000).max(10000).default(0),
    coverMediaId: nullableUuid,
    seoTitle: localized(120),
    seoDescription: localized(300),
    skillIds: uuidList,
    mediaIds: uuidList,
    relatedIds: uuidList,
  })
  .superRefine((v, ctx) => {
    if (v.startDate && v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: msg.dateOrder });
    }
  });
export type ExperienceInput = z.output<typeof experienceInputSchema>;
export type ExperienceFormValues = z.input<typeof experienceInputSchema>;

export const experienceTypeInputSchema = z.object({
  slug,
  name: localizedRequired(80),
  description: localized(400),
  icon: z.string().trim().max(40).nullable().optional().transform((v) => v || null),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-f]{6}$/i, { error: msg.invalidKey })
    .nullable()
    .optional()
    .or(z.literal(""))
    .transform((v) => v || null),
  visualStyle: z.enum(VISUAL_STYLES).default("generic"),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
  fields: fieldListSchema.default([]),
});
export type ExperienceTypeInput = z.output<typeof experienceTypeInputSchema>;
export type ExperienceTypeFormValues = z.input<typeof experienceTypeInputSchema>;

const coordinate = (min: number, max: number, message: string) =>
  z
    .union([z.number(), z.string()])
    .nullable()
    .optional()
    .transform((v, ctx) => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return Math.round(n * 1e6) / 1e6;
    });

export const locationInputSchema = z
  .object({
    slug,
    name: localizedRequired(160),
    city: localized(120),
    country: localized(120),
    description: localized(1000),
    latitude: coordinate(-90, 90, msg.latitude),
    longitude: coordinate(-180, 180, msg.longitude),
  })
  .superRefine((v, ctx) => {
    if ((v.latitude === null) !== (v.longitude === null)) {
      ctx.addIssue({ code: "custom", path: ["longitude"], message: msg.coordinatesPair });
    }
  });
export type LocationInput = z.output<typeof locationInputSchema>;
export type LocationFormValues = z.input<typeof locationInputSchema>;

export const skillInputSchema = z.object({
  slug,
  name: localizedRequired(80),
  category: z.string().trim().min(1, { error: msg.required }).max(60, { error: msg.tooLong }),
  icon: z.string().trim().max(40).nullable().optional().transform((v) => v || null),
  isActive: z.boolean().default(true),
});
export type SkillInput = z.output<typeof skillInputSchema>;
export type SkillFormValues = z.input<typeof skillInputSchema>;

export const achievementInputSchema = z.object({
  slug,
  title: localized(200).refine((v) => v.en.length > 0 || v.ar.length > 0, { error: msg.required }),
  description: localized(4000),
  issuer: localized(200),
  date: optionalDate,
  experienceId: nullableUuid,
  externalUrl: optionalUrl,
  mediaIds: uuidList,
});
export type AchievementInput = z.output<typeof achievementInputSchema>;
export type AchievementFormValues = z.input<typeof achievementInputSchema>;

export const journeyStopInputSchema = z.object({
  title: localizedRequired(160),
  description: localized(1500),
  isActive: z.boolean().default(true),
  theme: z.enum(JOURNEY_THEMES).default("violet"),
  locationId: nullableUuid,
  experienceIds: uuidList,
});
export type JourneyStopInput = z.output<typeof journeyStopInputSchema>;
export type JourneyStopFormValues = z.input<typeof journeyStopInputSchema>;

export const reorderSchema = z.array(uuid).min(1).max(500);

export const settingsInputSchema = z.object({
  ownerName: localized(120),
  tagline: localized(160),
  headline: localized(240),
  bio: localized(8000),
  contactIntro: localized(1000),
  contactEmail: z
    .union([z.literal(""), z.email({ error: msg.invalidEmail })])
    .nullable()
    .optional()
    .transform((v) => v || null),
  socialLinks: z
    .array(z.object({ label: z.string().trim().min(1, { error: msg.required }).max(60), url: httpUrl }))
    .max(12)
    .default([]),
  seoDescription: localized(300),
  resumeMediaId: nullableUuid,
});
export type SettingsInput = z.output<typeof settingsInputSchema>;
export type SettingsFormValues = z.input<typeof settingsInputSchema>;

export const mediaMetaSchema = z.object({
  alt: localized(300),
  title: localized(200),
});
export type MediaMetaInput = z.output<typeof mediaMetaSchema>;

export const MEDIA_RULES = {
  image: { mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"], maxBytes: 8 * 1024 * 1024 },
  pdf: { mimeTypes: ["application/pdf"], maxBytes: 15 * 1024 * 1024 },
} as const;

export { isoDate };
