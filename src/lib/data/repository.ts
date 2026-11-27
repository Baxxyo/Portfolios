import type {
  Achievement,
  AuditEntry,
  Experience,
  ExperienceType,
  JourneyStop,
  Location,
  Media,
  PublishStatus,
  SiteSettings,
  Skill,
} from "@/lib/domain/types";
import type {
  AchievementInput,
  ExperienceInput,
  ExperienceTypeInput,
  JourneyStopInput,
  LocationInput,
  MediaMetaInput,
  SettingsInput,
  SkillInput,
} from "@/lib/validation/entities";

export type ListScope = "public" | "admin";

export type NewMediaRecord = {
  bucket: "public-media" | "private-media";
  path: string;
  kind: "image" | "pdf";
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  alt: MediaMetaInput["alt"];
  title: MediaMetaInput["title"];
};

export type AuditInput = { entity: string; entityId: string | null; action: string; summary: string; snapshot?: unknown };

/** Thrown for expected, user-facing failures. `code` is an i18n key under `errors.*`. */
export class RepositoryError extends Error {
  constructor(
    public code: "notFound" | "conflict" | "inUse" | "forbidden" | "invalid" | "unavailable",
    message?: string,
  ) {
    super(message ?? code);
    this.name = "RepositoryError";
  }
}

/**
 * Storage-agnostic data access. Implemented by SupabaseRepository (production) and DemoRepository (local demo).
 * With scope "public" implementations must return published / active / public rows only, filtered at the data source.
 */
export interface Repository {
  listTypes(scope: ListScope): Promise<ExperienceType[]>;
  getType(id: string): Promise<ExperienceType | null>;
  createType(input: ExperienceTypeInput): Promise<ExperienceType>;
  updateType(id: string, input: ExperienceTypeInput): Promise<ExperienceType>;
  deleteType(id: string): Promise<void>;

  listLocations(scope: ListScope): Promise<Location[]>;
  getLocation(id: string): Promise<Location | null>;
  createLocation(input: LocationInput): Promise<Location>;
  updateLocation(id: string, input: LocationInput): Promise<Location>;
  deleteLocation(id: string): Promise<void>;

  listSkills(scope: ListScope): Promise<Skill[]>;
  createSkill(input: SkillInput): Promise<Skill>;
  updateSkill(id: string, input: SkillInput): Promise<Skill>;
  deleteSkill(id: string): Promise<void>;

  listExperiences(scope: ListScope): Promise<Experience[]>;
  getExperience(id: string): Promise<Experience | null>;
  createExperience(input: ExperienceInput, opts?: { isSample?: boolean }): Promise<Experience>;
  updateExperience(id: string, input: ExperienceInput): Promise<Experience>;
  setExperienceStatus(id: string, status: PublishStatus): Promise<Experience>;
  deleteExperience(id: string): Promise<void>;

  listAchievements(scope: ListScope): Promise<Achievement[]>;
  getAchievement(id: string): Promise<Achievement | null>;
  createAchievement(input: AchievementInput): Promise<Achievement>;
  updateAchievement(id: string, input: AchievementInput): Promise<Achievement>;
  setAchievementStatus(id: string, status: PublishStatus): Promise<Achievement>;
  deleteAchievement(id: string): Promise<void>;

  listMedia(scope: ListScope): Promise<Media[]>;
  getMedia(id: string): Promise<Media | null>;
  createMedia(record: NewMediaRecord): Promise<Media>;
  updateMediaMeta(id: string, meta: MediaMetaInput): Promise<Media>;
  replaceMediaFile(id: string, record: Omit<NewMediaRecord, "alt" | "title">): Promise<Media>;
  deleteMedia(id: string): Promise<void>;
  mediaUsage(id: string): Promise<{ experiences: number; achievements: number }>;

  listJourneyStops(scope: ListScope): Promise<JourneyStop[]>;
  getJourneyStop(id: string): Promise<JourneyStop | null>;
  createJourneyStop(input: JourneyStopInput): Promise<JourneyStop>;
  updateJourneyStop(id: string, input: JourneyStopInput): Promise<JourneyStop>;
  deleteJourneyStop(id: string): Promise<void>;
  reorderJourneyStops(orderedIds: string[]): Promise<void>;

  getSettings(): Promise<SiteSettings>;
  updateSettings(input: SettingsInput): Promise<SiteSettings>;

  addAudit(entry: AuditInput): Promise<void>;
  listAudit(limit: number, entity?: { entity: string; entityId: string }): Promise<AuditEntry[]>;
}

/** Resolves URLs for stored files. */
export interface MediaStorage {
  upload(bucket: NewMediaRecord["bucket"], path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  remove(bucket: NewMediaRecord["bucket"], path: string): Promise<void>;
  publicUrl(bucket: NewMediaRecord["bucket"], path: string): string;
  signedUrl(bucket: NewMediaRecord["bucket"], path: string, expiresInSeconds: number): Promise<string | null>;
}
