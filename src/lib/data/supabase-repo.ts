import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type {
  Achievement,
  AuditEntry,
  CustomData,
  Experience,
  ExperienceType,
  ExperienceTypeField,
  JourneyStop,
  Localized,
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
import { RepositoryError, type AuditInput, type ListScope, type MediaStorage, type NewMediaRecord, type Repository } from "./repository";

// Row shapes (snake_case, as stored) -------------------------------------------------
type TypeRow = {
  id: string; slug: string; name: Localized; description: Localized; icon: string | null; color: string | null;
  visual_style: ExperienceType["visualStyle"]; is_active: boolean; sort_order: number; created_at: string; updated_at: string;
  experience_type_fields?: FieldRow[];
};
type FieldRow = {
  id: string; type_id: string; key: string; label: Localized; help: Localized; kind: ExperienceTypeField["kind"]; required: boolean;
  localized: boolean; options: ExperienceTypeField["options"]; validation: ExperienceTypeField["validation"]; sort_order: number; show_publicly: boolean;
};
type LocationRow = {
  id: string; slug: string; name: Localized; city: Localized; country: Localized; description: Localized;
  latitude: number | null; longitude: number | null; created_at: string; updated_at: string;
};
type SkillRow = { id: string; slug: string; name: Localized; category: string; icon: string | null; is_active: boolean; created_at: string; updated_at: string };
type MediaRow = {
  id: string; bucket: string; path: string; kind: Media["kind"]; mime_type: string; size_bytes: number; width: number | null; height: number | null;
  alt: Localized; title: Localized; is_public: boolean; created_at: string; updated_at: string;
};
type ExperienceRow = {
  id: string; slug: string; type_id: string; location_id: string | null; status: PublishStatus; title: Localized; summary: Localized;
  description: Localized; role: Localized; organization: Localized; contributions: Localized; start_date: string | null; end_date: string | null;
  is_current: boolean; custom_data: CustomData; external_links: Experience["externalLinks"]; show_on_map: boolean; featured: boolean;
  sort_order: number; cover_media_id: string | null; seo_title: Localized; seo_description: Localized; is_sample: boolean;
  created_at: string; updated_at: string; published_at: string | null; submitted_at: string | null;
  experience_skills?: { skill_id: string }[];
  experience_media?: { media_id: string; sort_order: number }[];
  experience_relations?: { related_id: string }[];
};
type AchievementRow = {
  id: string; slug: string; status: PublishStatus; title: Localized; description: Localized; issuer: Localized; date: string | null;
  experience_id: string | null; external_url: string | null; is_sample: boolean; created_at: string; updated_at: string; published_at: string | null;
  achievement_media?: { media_id: string; sort_order: number }[];
};
type StopRow = {
  id: string; title: Localized; description: Localized; sort_order: number; is_active: boolean; theme: JourneyStop["theme"];
  location_id: string | null; created_at: string; updated_at: string; journey_stop_experiences?: { experience_id: string; sort_order: number }[];
};
type SettingsRow = {
  owner_name: Localized; tagline: Localized; headline: Localized; bio: Localized; contact_intro: Localized; contact_email: string | null;
  social_links: SiteSettings["socialLinks"]; seo_description: Localized; resume_media_id: string | null; updated_at: string;
};
type AuditRow = { id: string; entity: string; entity_id: string | null; action: string; summary: string; snapshot: unknown; created_at: string };

// Mappers ---------------------------------------------------------------------------
const toField = (r: FieldRow): ExperienceTypeField => ({
  id: r.id, typeId: r.type_id, key: r.key, label: r.label, help: r.help, kind: r.kind, required: r.required, localized: r.localized,
  options: r.options ?? [], validation: r.validation ?? {}, sortOrder: r.sort_order, showPublicly: r.show_publicly,
});
const toType = (r: TypeRow): ExperienceType => ({
  id: r.id, slug: r.slug, name: r.name, description: r.description, icon: r.icon, color: r.color, visualStyle: r.visual_style,
  isActive: r.is_active, sortOrder: r.sort_order, createdAt: r.created_at, updatedAt: r.updated_at,
  fields: (r.experience_type_fields ?? []).map(toField).sort((a, b) => a.sortOrder - b.sortOrder),
});
const toLocation = (r: LocationRow): Location => ({
  id: r.id, slug: r.slug, name: r.name, city: r.city, country: r.country, description: r.description,
  latitude: r.latitude, longitude: r.longitude, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toSkill = (r: SkillRow): Skill => ({
  id: r.id, slug: r.slug, name: r.name, category: r.category, icon: r.icon, isActive: r.is_active, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toMedia = (r: MediaRow): Media => ({
  id: r.id, bucket: r.bucket, path: r.path, kind: r.kind, mimeType: r.mime_type, sizeBytes: Number(r.size_bytes), width: r.width,
  height: r.height, alt: r.alt, title: r.title, isPublic: r.is_public, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toExperience = (r: ExperienceRow): Experience => ({
  id: r.id, slug: r.slug, typeId: r.type_id, locationId: r.location_id, status: r.status, title: r.title, summary: r.summary,
  description: r.description, role: r.role, organization: r.organization, contributions: r.contributions, startDate: r.start_date,
  endDate: r.end_date, isCurrent: r.is_current, customData: r.custom_data ?? {}, externalLinks: r.external_links ?? [],
  showOnMap: r.show_on_map, featured: r.featured, sortOrder: r.sort_order, coverMediaId: r.cover_media_id, seoTitle: r.seo_title,
  seoDescription: r.seo_description, isSample: r.is_sample, createdAt: r.created_at, updatedAt: r.updated_at,
  publishedAt: r.published_at, submittedAt: r.submitted_at,
  skillIds: (r.experience_skills ?? []).map((s) => s.skill_id),
  mediaIds: [...(r.experience_media ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((m) => m.media_id),
  relatedIds: (r.experience_relations ?? []).map((x) => x.related_id),
});
const toAchievement = (r: AchievementRow): Achievement => ({
  id: r.id, slug: r.slug, status: r.status, title: r.title, description: r.description, issuer: r.issuer, date: r.date,
  experienceId: r.experience_id, externalUrl: r.external_url, isSample: r.is_sample, createdAt: r.created_at, updatedAt: r.updated_at,
  publishedAt: r.published_at,
  mediaIds: [...(r.achievement_media ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((m) => m.media_id),
});
const toStop = (r: StopRow): JourneyStop => ({
  id: r.id, title: r.title, description: r.description, sortOrder: r.sort_order, isActive: r.is_active, theme: r.theme,
  locationId: r.location_id, createdAt: r.created_at, updatedAt: r.updated_at,
  experienceIds: [...(r.journey_stop_experiences ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((x) => x.experience_id),
});
const toSettings = (r: SettingsRow): SiteSettings => ({
  ownerName: r.owner_name, tagline: r.tagline, headline: r.headline, bio: r.bio, contactIntro: r.contact_intro,
  contactEmail: r.contact_email, socialLinks: r.social_links ?? [], seoDescription: r.seo_description,
  resumeMediaId: r.resume_media_id, updatedAt: r.updated_at,
});

function fail(error: PostgrestError | null): asserts error is null {
  if (!error) return;
  if (error.code === "23505") throw new RepositoryError("conflict", error.message);
  if (error.code === "23503") throw new RepositoryError("inUse", error.message);
  if (error.code === "23514" || error.code === "22P02") throw new RepositoryError("invalid", error.message);
  if (error.code === "42501" || error.code === "PGRST301") throw new RepositoryError("forbidden", error.message);
  if (error.code === "PGRST116") throw new RepositoryError("notFound", error.message);
  throw new RepositoryError("unavailable", error.message);
}

const EXPERIENCE_SELECT = "*, experience_skills(skill_id), experience_media(media_id, sort_order), experience_relations!experience_relations_experience_id_fkey(related_id)";

/**
 * Supabase implementation. Pass an anon client (no session) for public reads, or the cookie-bound client of the
 * signed-in admin for CMS operations. RLS enforces both cases; public queries also filter explicitly.
 */
export class SupabaseRepository implements Repository {
  constructor(private db: SupabaseClient) {}

  // Types
  async listTypes(scope: ListScope) {
    let q = this.db.from("experience_types").select("*, experience_type_fields(*)").order("sort_order");
    if (scope === "public") q = q.eq("is_active", true);
    const { data, error } = await q;
    fail(error);
    return (data as TypeRow[]).map(toType);
  }
  async getType(id: string) {
    const { data, error } = await this.db.from("experience_types").select("*, experience_type_fields(*)").eq("id", id).maybeSingle();
    fail(error);
    return data ? toType(data as TypeRow) : null;
  }
  private typeRow(input: ExperienceTypeInput) {
    return {
      slug: input.slug, name: input.name, description: input.description, icon: input.icon, color: input.color,
      visual_style: input.visualStyle, is_active: input.isActive, sort_order: input.sortOrder,
    };
  }
  private async syncFields(typeId: string, fields: ExperienceTypeInput["fields"]) {
    const { data: existing, error } = await this.db.from("experience_type_fields").select("id, key").eq("type_id", typeId);
    fail(error);
    const keep = new Set(fields.map((f) => f.key));
    const remove = (existing as { id: string; key: string }[]).filter((f) => !keep.has(f.key)).map((f) => f.id);
    if (remove.length) fail((await this.db.from("experience_type_fields").delete().in("id", remove)).error);
    if (fields.length) {
      const rows = fields.map((f, i) => ({
        type_id: typeId, key: f.key, label: f.label, help: f.help, kind: f.kind, required: f.required, localized: f.localized,
        options: f.options, validation: { min: f.validation.min ?? null, max: f.validation.max ?? null, pattern: f.validation.pattern || null },
        sort_order: f.sortOrder ?? i, show_publicly: f.showPublicly,
      }));
      fail((await this.db.from("experience_type_fields").upsert(rows, { onConflict: "type_id,key" })).error);
    }
  }
  async createType(input: ExperienceTypeInput) {
    const { data, error } = await this.db.from("experience_types").insert(this.typeRow(input)).select("id").single();
    fail(error);
    await this.syncFields(data.id, input.fields);
    return (await this.getType(data.id))!;
  }
  async updateType(id: string, input: ExperienceTypeInput) {
    fail((await this.db.from("experience_types").update(this.typeRow(input)).eq("id", id)).error);
    await this.syncFields(id, input.fields);
    const type = await this.getType(id);
    if (!type) throw new RepositoryError("notFound");
    return type;
  }
  async deleteType(id: string) {
    fail((await this.db.from("experience_types").delete().eq("id", id)).error);
  }

  // Locations
  async listLocations(_scope: ListScope) {
    // Public visibility is decided by RLS (locations used by published experiences or active journey stops).
    const { data, error } = await this.db.from("locations").select("*").order("slug");
    fail(error);
    return (data as LocationRow[]).map(toLocation);
  }
  async getLocation(id: string) {
    const { data, error } = await this.db.from("locations").select("*").eq("id", id).maybeSingle();
    fail(error);
    return data ? toLocation(data as LocationRow) : null;
  }
  async createLocation(input: LocationInput) {
    const { data, error } = await this.db.from("locations").insert(input).select("*").single();
    fail(error);
    return toLocation(data as LocationRow);
  }
  async updateLocation(id: string, input: LocationInput) {
    const { data, error } = await this.db.from("locations").update(input).eq("id", id).select("*").single();
    fail(error);
    return toLocation(data as LocationRow);
  }
  async deleteLocation(id: string) {
    fail((await this.db.from("locations").delete().eq("id", id)).error);
  }

  // Skills
  async listSkills(scope: ListScope) {
    let q = this.db.from("skills").select("*").order("category").order("slug");
    if (scope === "public") q = q.eq("is_active", true);
    const { data, error } = await q;
    fail(error);
    return (data as SkillRow[]).map(toSkill);
  }
  private skillRow(input: SkillInput) {
    return { slug: input.slug, name: input.name, category: input.category, icon: input.icon, is_active: input.isActive };
  }
  async createSkill(input: SkillInput) {
    const { data, error } = await this.db.from("skills").insert(this.skillRow(input)).select("*").single();
    fail(error);
    return toSkill(data as SkillRow);
  }
  async updateSkill(id: string, input: SkillInput) {
    const { data, error } = await this.db.from("skills").update(this.skillRow(input)).eq("id", id).select("*").single();
    fail(error);
    return toSkill(data as SkillRow);
  }
  async deleteSkill(id: string) {
    fail((await this.db.from("skills").delete().eq("id", id)).error);
  }

  // Experiences
  async listExperiences(scope: ListScope) {
    let q = this.db.from("experiences").select(EXPERIENCE_SELECT).order("sort_order").order("start_date", { ascending: false, nullsFirst: false });
    if (scope === "public") q = q.eq("status", "published");
    const { data, error } = await q;
    fail(error);
    return (data as ExperienceRow[]).map(toExperience);
  }
  async getExperience(id: string) {
    const { data, error } = await this.db.from("experiences").select(EXPERIENCE_SELECT).eq("id", id).maybeSingle();
    fail(error);
    return data ? toExperience(data as ExperienceRow) : null;
  }
  private experienceRow(input: ExperienceInput) {
    return {
      slug: input.slug, type_id: input.typeId, location_id: input.locationId, title: input.title, summary: input.summary,
      description: input.description, role: input.role, organization: input.organization, contributions: input.contributions,
      start_date: input.startDate, end_date: input.endDate, is_current: input.isCurrent, custom_data: input.customData,
      external_links: input.externalLinks, show_on_map: input.showOnMap, featured: input.featured, sort_order: input.sortOrder,
      cover_media_id: input.coverMediaId, seo_title: input.seoTitle, seo_description: input.seoDescription,
    };
  }
  private async syncExperienceLinks(id: string, input: ExperienceInput) {
    const sync = async (table: string, rows: Record<string, unknown>[]) => {
      fail((await this.db.from(table).delete().eq("experience_id", id)).error);
      if (rows.length) fail((await this.db.from(table).insert(rows)).error);
    };
    await sync("experience_skills", [...new Set(input.skillIds)].map((skill_id) => ({ experience_id: id, skill_id })));
    await sync("experience_media", [...new Set(input.mediaIds)].map((media_id, i) => ({ experience_id: id, media_id, sort_order: i })));
    await sync(
      "experience_relations",
      [...new Set(input.relatedIds)].filter((r) => r !== id).map((related_id) => ({ experience_id: id, related_id })),
    );
  }
  async createExperience(input: ExperienceInput, opts?: { isSample?: boolean }) {
    const { data, error } = await this.db
      .from("experiences")
      .insert({ ...this.experienceRow(input), status: "draft", is_sample: opts?.isSample ?? false })
      .select("id")
      .single();
    fail(error);
    await this.syncExperienceLinks(data.id, input);
    return (await this.getExperience(data.id))!;
  }
  async updateExperience(id: string, input: ExperienceInput) {
    fail((await this.db.from("experiences").update(this.experienceRow(input)).eq("id", id)).error);
    await this.syncExperienceLinks(id, input);
    const exp = await this.getExperience(id);
    if (!exp) throw new RepositoryError("notFound");
    return exp;
  }
  async setExperienceStatus(id: string, status: PublishStatus) {
    fail((await this.db.from("experiences").update({ status }).eq("id", id)).error);
    const exp = await this.getExperience(id);
    if (!exp) throw new RepositoryError("notFound");
    return exp;
  }
  async deleteExperience(id: string) {
    fail((await this.db.from("experiences").delete().eq("id", id)).error);
  }

  // Achievements
  async listAchievements(scope: ListScope) {
    let q = this.db.from("achievements").select("*, achievement_media(media_id, sort_order)").order("date", { ascending: false, nullsFirst: false });
    if (scope === "public") q = q.eq("status", "published");
    const { data, error } = await q;
    fail(error);
    return (data as AchievementRow[]).map(toAchievement);
  }
  async getAchievement(id: string) {
    const { data, error } = await this.db.from("achievements").select("*, achievement_media(media_id, sort_order)").eq("id", id).maybeSingle();
    fail(error);
    return data ? toAchievement(data as AchievementRow) : null;
  }
  private achievementRow(input: AchievementInput) {
    return {
      slug: input.slug, title: input.title, description: input.description, issuer: input.issuer, date: input.date,
      experience_id: input.experienceId, external_url: input.externalUrl,
    };
  }
  private async syncAchievementMedia(id: string, mediaIds: string[]) {
    fail((await this.db.from("achievement_media").delete().eq("achievement_id", id)).error);
    const rows = [...new Set(mediaIds)].map((media_id, i) => ({ achievement_id: id, media_id, sort_order: i }));
    if (rows.length) fail((await this.db.from("achievement_media").insert(rows)).error);
  }
  async createAchievement(input: AchievementInput) {
    const { data, error } = await this.db.from("achievements").insert({ ...this.achievementRow(input), status: "draft" }).select("id").single();
    fail(error);
    await this.syncAchievementMedia(data.id, input.mediaIds);
    return (await this.getAchievement(data.id))!;
  }
  async updateAchievement(id: string, input: AchievementInput) {
    fail((await this.db.from("achievements").update(this.achievementRow(input)).eq("id", id)).error);
    await this.syncAchievementMedia(id, input.mediaIds);
    const a = await this.getAchievement(id);
    if (!a) throw new RepositoryError("notFound");
    return a;
  }
  async setAchievementStatus(id: string, status: PublishStatus) {
    fail((await this.db.from("achievements").update({ status }).eq("id", id)).error);
    const a = await this.getAchievement(id);
    if (!a) throw new RepositoryError("notFound");
    return a;
  }
  async deleteAchievement(id: string) {
    fail((await this.db.from("achievements").delete().eq("id", id)).error);
  }

  // Media
  async listMedia(scope: ListScope) {
    let q = this.db.from("media").select("*").order("created_at", { ascending: false });
    if (scope === "public") q = q.eq("is_public", true);
    const { data, error } = await q;
    fail(error);
    return (data as MediaRow[]).map(toMedia);
  }
  async getMedia(id: string) {
    const { data, error } = await this.db.from("media").select("*").eq("id", id).maybeSingle();
    fail(error);
    return data ? toMedia(data as MediaRow) : null;
  }
  async createMedia(r: NewMediaRecord) {
    const { data, error } = await this.db
      .from("media")
      .insert({ bucket: r.bucket, path: r.path, kind: r.kind, mime_type: r.mimeType, size_bytes: r.sizeBytes, width: r.width, height: r.height, alt: r.alt, title: r.title })
      .select("*")
      .single();
    fail(error);
    return toMedia(data as MediaRow);
  }
  async updateMediaMeta(id: string, meta: MediaMetaInput) {
    const { data, error } = await this.db.from("media").update(meta).eq("id", id).select("*").single();
    fail(error);
    return toMedia(data as MediaRow);
  }
  async replaceMediaFile(id: string, r: Omit<NewMediaRecord, "alt" | "title">) {
    const { data, error } = await this.db
      .from("media")
      .update({ bucket: r.bucket, path: r.path, kind: r.kind, mime_type: r.mimeType, size_bytes: r.sizeBytes, width: r.width, height: r.height })
      .eq("id", id)
      .select("*")
      .single();
    fail(error);
    return toMedia(data as MediaRow);
  }
  async deleteMedia(id: string) {
    fail((await this.db.from("media").delete().eq("id", id)).error);
  }
  async mediaUsage(id: string) {
    const [a, b, c] = await Promise.all([
      this.db.from("experience_media").select("experience_id", { count: "exact", head: true }).eq("media_id", id),
      this.db.from("experiences").select("id", { count: "exact", head: true }).eq("cover_media_id", id),
      this.db.from("achievement_media").select("achievement_id", { count: "exact", head: true }).eq("media_id", id),
    ]);
    fail(a.error);
    fail(b.error);
    fail(c.error);
    return { experiences: (a.count ?? 0) + (b.count ?? 0), achievements: c.count ?? 0 };
  }

  // Journey
  async listJourneyStops(scope: ListScope) {
    let q = this.db.from("journey_stops").select("*, journey_stop_experiences(experience_id, sort_order)").order("sort_order");
    if (scope === "public") q = q.eq("is_active", true);
    const { data, error } = await q;
    fail(error);
    return (data as StopRow[]).map(toStop);
  }
  async getJourneyStop(id: string) {
    const { data, error } = await this.db.from("journey_stops").select("*, journey_stop_experiences(experience_id, sort_order)").eq("id", id).maybeSingle();
    fail(error);
    return data ? toStop(data as StopRow) : null;
  }
  private stopRow(input: JourneyStopInput) {
    return { title: input.title, description: input.description, is_active: input.isActive, theme: input.theme, location_id: input.locationId };
  }
  private async syncStopExperiences(id: string, ids: string[]) {
    fail((await this.db.from("journey_stop_experiences").delete().eq("stop_id", id)).error);
    const rows = [...new Set(ids)].map((experience_id, i) => ({ stop_id: id, experience_id, sort_order: i }));
    if (rows.length) fail((await this.db.from("journey_stop_experiences").insert(rows)).error);
  }
  async createJourneyStop(input: JourneyStopInput) {
    const { data: last } = await this.db.from("journey_stops").select("sort_order").order("sort_order", { ascending: false }).limit(1);
    const sortOrder = ((last as { sort_order: number }[] | null)?.[0]?.sort_order ?? -1) + 1;
    const { data, error } = await this.db.from("journey_stops").insert({ ...this.stopRow(input), sort_order: sortOrder }).select("id").single();
    fail(error);
    await this.syncStopExperiences(data.id, input.experienceIds);
    return (await this.getJourneyStop(data.id))!;
  }
  async updateJourneyStop(id: string, input: JourneyStopInput) {
    fail((await this.db.from("journey_stops").update(this.stopRow(input)).eq("id", id)).error);
    await this.syncStopExperiences(id, input.experienceIds);
    const s = await this.getJourneyStop(id);
    if (!s) throw new RepositoryError("notFound");
    return s;
  }
  async deleteJourneyStop(id: string) {
    fail((await this.db.from("journey_stops").delete().eq("id", id)).error);
  }
  async reorderJourneyStops(orderedIds: string[]) {
    for (const [index, id] of orderedIds.entries()) {
      fail((await this.db.from("journey_stops").update({ sort_order: index }).eq("id", id)).error);
    }
  }

  // Settings & audit
  async getSettings() {
    const { data, error } = await this.db.from("site_settings").select("*").eq("id", 1).maybeSingle();
    fail(error);
    if (!data) throw new RepositoryError("notFound", "site_settings row missing; run migrations");
    return toSettings(data as SettingsRow);
  }
  async updateSettings(input: SettingsInput) {
    const { data, error } = await this.db
      .from("site_settings")
      .update({
        owner_name: input.ownerName, tagline: input.tagline, headline: input.headline, bio: input.bio, contact_intro: input.contactIntro,
        contact_email: input.contactEmail, social_links: input.socialLinks, seo_description: input.seoDescription, resume_media_id: input.resumeMediaId,
      })
      .eq("id", 1)
      .select("*")
      .single();
    fail(error);
    return toSettings(data as SettingsRow);
  }
  async addAudit(entry: AuditInput) {
    const { error } = await this.db.from("audit_logs").insert({
      entity: entry.entity, entity_id: entry.entityId, action: entry.action, summary: entry.summary, snapshot: entry.snapshot ?? null,
    });
    fail(error);
  }
  async listAudit(limit: number, filter?: { entity: string; entityId: string }) {
    let q = this.db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(limit);
    if (filter) q = q.eq("entity", filter.entity).eq("entity_id", filter.entityId);
    const { data, error } = await q;
    fail(error);
    return (data as AuditRow[]).map(
      (r): AuditEntry => ({ id: r.id, entity: r.entity, entityId: r.entity_id, action: r.action, summary: r.summary, snapshot: r.snapshot, createdAt: r.created_at }),
    );
  }
}

export class SupabaseStorage implements MediaStorage {
  constructor(private db: SupabaseClient) {}
  async upload(bucket: NewMediaRecord["bucket"], path: string, bytes: Uint8Array, contentType: string) {
    const { error } = await this.db.storage.from(bucket).upload(path, bytes, { contentType, upsert: false, cacheControl: "31536000" });
    if (error) throw new RepositoryError("unavailable", error.message);
  }
  async remove(bucket: NewMediaRecord["bucket"], path: string) {
    const { error } = await this.db.storage.from(bucket).remove([path]);
    if (error) throw new RepositoryError("unavailable", error.message);
  }
  publicUrl(bucket: NewMediaRecord["bucket"], path: string) {
    return this.db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }
  async signedUrl(bucket: NewMediaRecord["bucket"], path: string, expiresInSeconds: number) {
    const { data, error } = await this.db.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
    if (error) return null;
    return data.signedUrl;
  }
}
