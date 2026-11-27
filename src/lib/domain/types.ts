import type { Locale } from "@/i18n/routing";

/** Bilingual text stored as JSONB `{ "en": "...", "ar": "..." }`. Missing translations are empty strings. */
export type Localized = { en: string; ar: string };

export const STATUSES = ["draft", "review", "published", "archived"] as const;
export type PublishStatus = (typeof STATUSES)[number];

export const FIELD_KINDS = ["text", "textarea", "number", "date", "url", "boolean", "select", "multiselect", "file"] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

/** Visual treatment used by the public site. New types default to "generic"; no code change is needed for new types. */
export const VISUAL_STYLES = ["generic", "project", "event", "leadership", "learning", "research", "volunteering"] as const;
export type VisualStyle = (typeof VISUAL_STYLES)[number];

export const JOURNEY_THEMES = ["violet", "cyan", "silver", "aurora"] as const;
export type JourneyTheme = (typeof JOURNEY_THEMES)[number];

export type FieldOption = { value: string; label: Localized };

export type FieldValidation = {
  min?: number | null; // number: minimum value; text: minimum length
  max?: number | null; // number: maximum value; text: maximum length
  pattern?: string | null; // text only, JavaScript regular expression source
};

export type ExperienceTypeField = {
  id: string;
  typeId: string;
  key: string;
  label: Localized;
  help: Localized;
  kind: FieldKind;
  required: boolean;
  localized: boolean; // text/textarea: value has en + ar
  options: FieldOption[];
  validation: FieldValidation;
  sortOrder: number;
  showPublicly: boolean;
};

export type ExperienceType = {
  id: string;
  slug: string;
  name: Localized;
  description: Localized;
  icon: string | null;
  color: string | null;
  visualStyle: VisualStyle;
  isActive: boolean;
  sortOrder: number;
  fields: ExperienceTypeField[];
  createdAt: string;
  updatedAt: string;
};

export type Location = {
  id: string;
  slug: string;
  name: Localized;
  city: Localized;
  country: Localized;
  description: Localized;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
};

export type Skill = {
  id: string;
  slug: string;
  name: Localized;
  category: string;
  icon: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MediaKind = "image" | "pdf";
export type Media = {
  id: string;
  bucket: string;
  path: string;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  alt: Localized;
  title: Localized;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  /** Resolved at read time: public URL for public media, short-lived signed URL (admin only) for private media. */
  url?: string | null;
};

export type ExternalLink = { label: Localized; url: string };

/** Custom field values keyed by field key. Localized text values are `{en, ar}`. */
export type CustomValue = string | number | boolean | string[] | Localized | null;
export type CustomData = Record<string, CustomValue>;

export type Experience = {
  id: string;
  slug: string;
  typeId: string;
  locationId: string | null;
  status: PublishStatus;
  title: Localized;
  summary: Localized;
  description: Localized;
  role: Localized;
  organization: Localized;
  contributions: Localized; // one contribution per line
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null;
  isCurrent: boolean;
  customData: CustomData;
  externalLinks: ExternalLink[];
  showOnMap: boolean;
  featured: boolean;
  sortOrder: number;
  coverMediaId: string | null;
  seoTitle: Localized;
  seoDescription: Localized;
  isSample: boolean;
  skillIds: string[];
  mediaIds: string[];
  relatedIds: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  submittedAt: string | null;
};

/** Experience with its relations resolved, as rendered by public pages and previews. */
export type ExperienceView = Experience & {
  type: ExperienceType | null;
  location: Location | null;
  skills: Skill[];
  media: Media[];
  cover: Media | null;
  /** Files referenced by "file" custom fields that are visible in the current context. */
  customMedia: Media[];
  related: Pick<Experience, "id" | "slug" | "title" | "summary">[];
};

export type Achievement = {
  id: string;
  slug: string;
  status: PublishStatus;
  title: Localized;
  description: Localized;
  issuer: Localized;
  date: string | null;
  experienceId: string | null;
  externalUrl: string | null;
  isSample: boolean;
  mediaIds: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type AchievementView = Achievement & {
  media: Media[];
  experience: Pick<Experience, "id" | "slug" | "title"> | null;
};

export type JourneyStop = {
  id: string;
  title: Localized;
  description: Localized;
  sortOrder: number;
  isActive: boolean;
  theme: JourneyTheme;
  locationId: string | null;
  experienceIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type JourneyStopView = JourneyStop & {
  location: Location | null;
  experiences: Pick<ExperienceView, "id" | "slug" | "title" | "summary" | "location" | "type">[];
};

export type SocialLink = { label: string; url: string };

export type SiteSettings = {
  ownerName: Localized;
  tagline: Localized;
  headline: Localized;
  bio: Localized;
  contactIntro: Localized;
  contactEmail: string | null;
  socialLinks: SocialLink[];
  seoDescription: Localized;
  resumeMediaId: string | null;
  updatedAt: string;
};

export type AuditEntry = {
  id: string;
  entity: string;
  entityId: string | null;
  action: string;
  summary: string;
  snapshot: unknown;
  createdAt: string;
};

export type DashboardStats = {
  experiences: Record<PublishStatus, number>;
  achievements: Record<PublishStatus, number>;
  types: number;
  locations: number;
  locationsMissingCoordinates: number;
  skills: number;
  media: number;
  journeyStops: number;
  missingTranslations: { entity: string; id: string; label: string }[];
};

export function emptyLocalized(): Localized {
  return { en: "", ar: "" };
}

export function pick(value: Localized | null | undefined, locale: Locale): string {
  if (!value) return "";
  return (value[locale] ?? "").trim();
}

/** Returns the requested language, falling back to the other one so a page never shows an empty title. */
export function pickWithFallback(value: Localized | null | undefined, locale: Locale): string {
  if (!value) return "";
  const own = (value[locale] ?? "").trim();
  if (own) return own;
  return (value[locale === "en" ? "ar" : "en"] ?? "").trim();
}

export function isFilled(value: Localized | null | undefined): boolean {
  return Boolean(value && value.en.trim() && value.ar.trim());
}

export function hasAny(value: Localized | null | undefined): boolean {
  return Boolean(value && (value.en.trim() || value.ar.trim()));
}
