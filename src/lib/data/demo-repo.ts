import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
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
import { emptyLocalized, isFilled } from "@/lib/domain/types";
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
import {
  SEED_SAMPLE_EXPERIENCES,
  SEED_SETTINGS,
  SEED_SKILLS,
  SEED_TYPES,
  SHOWCASE_EXPERIENCES,
  SHOWCASE_LOCATIONS,
} from "./seed-data";

type DemoDb = {
  version: 1;
  types: ExperienceType[];
  locations: Location[];
  skills: Skill[];
  experiences: Experience[];
  achievements: Achievement[];
  media: Media[];
  journey: JourneyStop[];
  settings: SiteSettings;
  audit: AuditEntry[];
};

const now = () => new Date().toISOString();

function emptySettings(): SiteSettings {
  return {
    ownerName: emptyLocalized(),
    tagline: emptyLocalized(),
    headline: emptyLocalized(),
    bio: emptyLocalized(),
    contactIntro: emptyLocalized(),
    contactEmail: null,
    socialLinks: [],
    seoDescription: emptyLocalized(),
    resumeMediaId: null,
    updatedAt: now(),
  };
}

function buildType(input: ExperienceTypeInput, id: string, existing?: ExperienceType): ExperienceType {
  const ts = now();
  return {
    id,
    slug: input.slug,
    name: input.name,
    description: input.description,
    icon: input.icon ?? null,
    color: input.color ?? null,
    visualStyle: input.visualStyle,
    isActive: input.isActive,
    sortOrder: input.sortOrder,
    fields: input.fields.map((f, i) => {
      const prev = existing?.fields.find((p) => (f.id && p.id === f.id) || p.key === f.key);
      return {
        id: prev?.id ?? randomUUID(),
        typeId: id,
        key: f.key,
        label: f.label,
        help: f.help,
        kind: f.kind,
        required: f.required,
        localized: f.localized,
        options: f.options,
        validation: { min: f.validation.min ?? null, max: f.validation.max ?? null, pattern: f.validation.pattern || null },
        sortOrder: f.sortOrder ?? i,
        showPublicly: f.showPublicly,
      };
    }),
    createdAt: existing?.createdAt ?? ts,
    updatedAt: ts,
  };
}

function seedDb(showcase: boolean): DemoDb {
  const db: DemoDb = {
    version: 1,
    types: [],
    locations: [],
    skills: [],
    experiences: [],
    achievements: [],
    media: [],
    journey: [],
    settings: { ...emptySettings(), ...SEED_SETTINGS },
    audit: [],
  };
  for (const t of SEED_TYPES) db.types.push(buildType(t, randomUUID()));
  for (const s of SEED_SKILLS) db.skills.push({ id: randomUUID(), ...s, icon: s.icon ?? null, createdAt: now(), updatedAt: now() });
  const project = db.types.find((t) => t.slug === "project")!;
  for (const s of SEED_SAMPLE_EXPERIENCES) {
    db.experiences.push(blankExperience({ ...s, typeId: project.id, isSample: true }));
  }
  if (showcase) {
    for (const l of SHOWCASE_LOCATIONS) {
      db.locations.push({ id: randomUUID(), ...l, description: emptyLocalized(), createdAt: now(), updatedAt: now() });
    }
    const ids: string[] = [];
    for (const e of SHOWCASE_EXPERIENCES) {
      const type = db.types.find((t) => t.slug === e.type)!;
      const loc = db.locations.find((l) => l.slug === e.location)!;
      const exp = blankExperience({ slug: e.slug, title: e.title, summary: e.summary, description: e.description, typeId: type.id, isSample: true });
      exp.locationId = loc.id;
      exp.status = "published";
      exp.publishedAt = now();
      db.experiences.push(exp);
      ids.push(exp.id);
    }
    db.journey.push(
      { id: randomUUID(), title: { en: "Demo chapter: Riyadh", ar: "فصل تجريبي: الرياض" }, description: { en: "Fictional journey stop.", ar: "محطة رحلة وهمية." }, sortOrder: 0, isActive: true, theme: "violet", locationId: null, experienceIds: [ids[0], ids[1]], createdAt: now(), updatedAt: now() },
      { id: randomUUID(), title: { en: "Demo chapter: Jeddah", ar: "فصل تجريبي: جدة" }, description: { en: "Fictional journey stop.", ar: "محطة رحلة وهمية." }, sortOrder: 1, isActive: true, theme: "cyan", locationId: null, experienceIds: [ids[2]], createdAt: now(), updatedAt: now() },
      { id: randomUUID(), title: { en: "Demo chapter: Eastern Province", ar: "فصل تجريبي: المنطقة الشرقية" }, description: { en: "Fictional journey stop.", ar: "محطة رحلة وهمية." }, sortOrder: 2, isActive: true, theme: "aurora", locationId: null, experienceIds: [ids[3]], createdAt: now(), updatedAt: now() },
      { id: randomUUID(), title: { en: "Demo chapter: AlUla", ar: "فصل تجريبي: العلا" }, description: { en: "Fictional journey stop.", ar: "محطة رحلة وهمية." }, sortOrder: 3, isActive: true, theme: "silver", locationId: null, experienceIds: [ids[4]], createdAt: now(), updatedAt: now() },
    );
  }
  return db;
}

function blankExperience(p: {
  slug: string;
  title: Experience["title"];
  summary: Experience["summary"];
  description: Experience["description"];
  typeId: string;
  isSample: boolean;
}): Experience {
  const ts = now();
  return {
    id: randomUUID(),
    slug: p.slug,
    typeId: p.typeId,
    locationId: null,
    status: "draft",
    title: p.title,
    summary: p.summary,
    description: p.description,
    role: emptyLocalized(),
    organization: emptyLocalized(),
    contributions: emptyLocalized(),
    startDate: null,
    endDate: null,
    isCurrent: false,
    customData: {},
    externalLinks: [],
    showOnMap: true,
    featured: false,
    sortOrder: 0,
    coverMediaId: null,
    seoTitle: emptyLocalized(),
    seoDescription: emptyLocalized(),
    isSample: p.isSample,
    skillIds: [],
    mediaIds: [],
    relatedIds: [],
    createdAt: ts,
    updatedAt: ts,
    publishedAt: null,
    submittedAt: null,
  };
}

/** Local JSON-file store for demo mode. Not for production: single process, no auth at the data layer. */
export class DemoRepository implements Repository {
  private file: string;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private dir: string, private showcase = process.env.DEMO_SHOWCASE === "true") {
    this.file = path.join(dir, "db.json");
  }

  private seeding: Promise<void> | null = null;

  private async read(): Promise<DemoDb> {
    try {
      return JSON.parse(await fs.readFile(this.file, "utf8")) as DemoDb;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      // First run: seed exactly once even when many requests arrive together.
      this.seeding ??= (async () => {
        await fs.mkdir(this.dir, { recursive: true });
        try {
          await fs.writeFile(this.file, JSON.stringify(seedDb(this.showcase), null, 2), { flag: "wx" });
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        }
      })();
      await this.seeding;
      return JSON.parse(await fs.readFile(this.file, "utf8")) as DemoDb;
    }
  }

  private async write(db: DemoDb) {
    await fs.mkdir(this.dir, { recursive: true });
    const tmp = `${this.file}.${process.pid}.${randomUUID()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(db, null, 2));
    await fs.rename(tmp, this.file);
  }

  /** Serializes read-modify-write cycles within this process. */
  private mutate<T>(fn: (db: DemoDb) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const db = await this.read();
      const result = fn(db);
      await this.write(db);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private ensureUnique<T extends { id: string; slug: string }>(list: T[], slug: string, id?: string) {
    if (list.some((x) => x.slug === slug && x.id !== id)) throw new RepositoryError("conflict", `slug "${slug}" already exists`);
  }

  private find<T extends { id: string }>(list: T[], id: string): T {
    const item = list.find((x) => x.id === id);
    if (!item) throw new RepositoryError("notFound");
    return item;
  }

  // Types ---------------------------------------------------------------------
  async listTypes(scope: ListScope) {
    const db = await this.read();
    return db.types.filter((t) => scope === "admin" || t.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  }
  async getType(id: string) {
    return (await this.read()).types.find((t) => t.id === id) ?? null;
  }
  createType(input: ExperienceTypeInput) {
    return this.mutate((db) => {
      this.ensureUnique(db.types, input.slug);
      const type = buildType(input, randomUUID());
      db.types.push(type);
      return type;
    });
  }
  updateType(id: string, input: ExperienceTypeInput) {
    return this.mutate((db) => {
      const existing = this.find(db.types, id);
      this.ensureUnique(db.types, input.slug, id);
      const type = buildType(input, id, existing);
      db.types[db.types.indexOf(existing)] = type;
      return type;
    });
  }
  deleteType(id: string) {
    return this.mutate((db) => {
      this.find(db.types, id);
      if (db.experiences.some((e) => e.typeId === id)) throw new RepositoryError("inUse");
      db.types = db.types.filter((t) => t.id !== id);
    });
  }

  // Locations -------------------------------------------------------------------
  async listLocations(scope: ListScope) {
    const db = await this.read();
    const list =
      scope === "admin"
        ? db.locations
        : db.locations.filter(
            (l) =>
              db.experiences.some((e) => e.locationId === l.id && e.status === "published") ||
              db.journey.some((s) => s.locationId === l.id && s.isActive),
          );
    return [...list].sort((a, b) => a.name.en.localeCompare(b.name.en));
  }
  async getLocation(id: string) {
    return (await this.read()).locations.find((l) => l.id === id) ?? null;
  }
  createLocation(input: LocationInput) {
    return this.mutate((db) => {
      this.ensureUnique(db.locations, input.slug);
      const loc: Location = { id: randomUUID(), ...input, createdAt: now(), updatedAt: now() };
      db.locations.push(loc);
      return loc;
    });
  }
  updateLocation(id: string, input: LocationInput) {
    return this.mutate((db) => {
      const existing = this.find(db.locations, id);
      this.ensureUnique(db.locations, input.slug, id);
      Object.assign(existing, input, { updatedAt: now() });
      return existing;
    });
  }
  deleteLocation(id: string) {
    return this.mutate((db) => {
      this.find(db.locations, id);
      db.locations = db.locations.filter((l) => l.id !== id);
      for (const e of db.experiences) if (e.locationId === id) e.locationId = null;
      for (const s of db.journey) if (s.locationId === id) s.locationId = null;
    });
  }

  // Skills ----------------------------------------------------------------------
  async listSkills(scope: ListScope) {
    const db = await this.read();
    return db.skills.filter((s) => scope === "admin" || s.isActive).sort((a, b) => a.category.localeCompare(b.category) || a.name.en.localeCompare(b.name.en));
  }
  private ensureSkillUnique(db: DemoDb, input: SkillInput, id?: string) {
    this.ensureUnique(db.skills, input.slug, id);
    const en = input.name.en.trim().toLowerCase();
    const ar = input.name.ar.trim();
    if (db.skills.some((s) => s.id !== id && (s.name.en.trim().toLowerCase() === en || s.name.ar.trim() === ar))) {
      throw new RepositoryError("conflict", "duplicate skill name");
    }
  }
  createSkill(input: SkillInput) {
    return this.mutate((db) => {
      this.ensureSkillUnique(db, input);
      const skill: Skill = { id: randomUUID(), ...input, icon: input.icon ?? null, createdAt: now(), updatedAt: now() };
      db.skills.push(skill);
      return skill;
    });
  }
  updateSkill(id: string, input: SkillInput) {
    return this.mutate((db) => {
      const existing = this.find(db.skills, id);
      this.ensureSkillUnique(db, input, id);
      Object.assign(existing, input, { updatedAt: now() });
      return existing;
    });
  }
  deleteSkill(id: string) {
    return this.mutate((db) => {
      this.find(db.skills, id);
      db.skills = db.skills.filter((s) => s.id !== id);
      for (const e of db.experiences) e.skillIds = e.skillIds.filter((x) => x !== id);
    });
  }

  // Experiences -----------------------------------------------------------------
  async listExperiences(scope: ListScope) {
    const db = await this.read();
    const list = db.experiences.filter((e) => scope === "admin" || e.status === "published");
    if (scope === "public") {
      const published = new Set(list.map((e) => e.id));
      return list.map((e) => ({ ...e, relatedIds: e.relatedIds.filter((r) => published.has(r)) }));
    }
    return list;
  }
  async getExperience(id: string) {
    return (await this.read()).experiences.find((e) => e.id === id) ?? null;
  }
  private applyExperienceInput(db: DemoDb, target: Experience, input: ExperienceInput) {
    if (!db.types.some((t) => t.id === input.typeId)) throw new RepositoryError("invalid", "unknown type");
    if (input.locationId && !db.locations.some((l) => l.id === input.locationId)) throw new RepositoryError("invalid", "unknown location");
    const validMedia = new Set(db.media.map((m) => m.id));
    const validSkills = new Set(db.skills.map((s) => s.id));
    const validExp = new Set(db.experiences.map((e) => e.id));
    Object.assign(target, {
      ...input,
      customData: input.customData as Experience["customData"],
      skillIds: [...new Set(input.skillIds)].filter((x) => validSkills.has(x)),
      mediaIds: [...new Set(input.mediaIds)].filter((x) => validMedia.has(x)),
      relatedIds: [...new Set(input.relatedIds)].filter((x) => validExp.has(x) && x !== target.id),
      coverMediaId: input.coverMediaId && validMedia.has(input.coverMediaId) ? input.coverMediaId : null,
      updatedAt: now(),
    });
    if (target.status === "published") this.assertPublishable(target);
  }
  private assertPublishable(e: Experience) {
    if (!isFilled(e.title) || !isFilled(e.summary) || !isFilled(e.description)) {
      throw new RepositoryError("invalid", "experiences_publishable");
    }
  }
  createExperience(input: ExperienceInput, opts?: { isSample?: boolean }) {
    return this.mutate((db) => {
      this.ensureUnique(db.experiences, input.slug);
      const exp = blankExperience({ ...input, isSample: opts?.isSample ?? false });
      this.applyExperienceInput(db, exp, input);
      db.experiences.push(exp);
      return exp;
    });
  }
  updateExperience(id: string, input: ExperienceInput) {
    return this.mutate((db) => {
      const existing = this.find(db.experiences, id);
      this.ensureUnique(db.experiences, input.slug, id);
      const copy = structuredClone(existing);
      this.applyExperienceInput(db, copy, input);
      db.experiences[db.experiences.indexOf(existing)] = copy;
      return copy;
    });
  }
  setExperienceStatus(id: string, status: PublishStatus) {
    return this.mutate((db) => {
      const e = this.find(db.experiences, id);
      if (status === "published") this.assertPublishable(e);
      if (e.status !== status) {
        if (status === "published") e.publishedAt = now();
        if (status === "draft") e.publishedAt = null;
        if (status === "review") e.submittedAt = now();
      }
      e.status = status;
      e.updatedAt = now();
      return e;
    });
  }
  deleteExperience(id: string) {
    return this.mutate((db) => {
      this.find(db.experiences, id);
      db.experiences = db.experiences.filter((e) => e.id !== id);
      for (const e of db.experiences) e.relatedIds = e.relatedIds.filter((x) => x !== id);
      for (const a of db.achievements) if (a.experienceId === id) a.experienceId = null;
      for (const s of db.journey) s.experienceIds = s.experienceIds.filter((x) => x !== id);
    });
  }

  // Achievements ----------------------------------------------------------------
  async listAchievements(scope: ListScope) {
    const db = await this.read();
    return db.achievements.filter((a) => scope === "admin" || a.status === "published");
  }
  async getAchievement(id: string) {
    return (await this.read()).achievements.find((a) => a.id === id) ?? null;
  }
  private assertAchievementPublishable(a: Achievement) {
    if (!isFilled(a.title) || !isFilled(a.description) || !isFilled(a.issuer)) throw new RepositoryError("invalid", "achievements_publishable");
  }
  createAchievement(input: AchievementInput) {
    return this.mutate((db) => {
      this.ensureUnique(db.achievements, input.slug);
      const validMedia = new Set(db.media.map((m) => m.id));
      const a: Achievement = {
        id: randomUUID(),
        status: "draft",
        isSample: false,
        ...input,
        experienceId: input.experienceId && db.experiences.some((e) => e.id === input.experienceId) ? input.experienceId : null,
        mediaIds: input.mediaIds.filter((m) => validMedia.has(m)),
        createdAt: now(),
        updatedAt: now(),
        publishedAt: null,
      };
      db.achievements.push(a);
      return a;
    });
  }
  updateAchievement(id: string, input: AchievementInput) {
    return this.mutate((db) => {
      const existing = this.find(db.achievements, id);
      this.ensureUnique(db.achievements, input.slug, id);
      const validMedia = new Set(db.media.map((m) => m.id));
      const next = {
        ...existing,
        ...input,
        experienceId: input.experienceId && db.experiences.some((e) => e.id === input.experienceId) ? input.experienceId : null,
        mediaIds: input.mediaIds.filter((m) => validMedia.has(m)),
        updatedAt: now(),
      };
      if (next.status === "published") this.assertAchievementPublishable(next);
      db.achievements[db.achievements.indexOf(existing)] = next;
      return next;
    });
  }
  setAchievementStatus(id: string, status: PublishStatus) {
    return this.mutate((db) => {
      const a = this.find(db.achievements, id);
      if (status === "published") this.assertAchievementPublishable(a);
      if (a.status !== status) {
        if (status === "published") a.publishedAt = now();
        if (status === "draft") a.publishedAt = null;
      }
      a.status = status;
      a.updatedAt = now();
      return a;
    });
  }
  deleteAchievement(id: string) {
    return this.mutate((db) => {
      this.find(db.achievements, id);
      db.achievements = db.achievements.filter((a) => a.id !== id);
    });
  }

  // Media -----------------------------------------------------------------------
  async listMedia(scope: ListScope) {
    const db = await this.read();
    return db.media.filter((m) => scope === "admin" || m.isPublic).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async getMedia(id: string) {
    return (await this.read()).media.find((m) => m.id === id) ?? null;
  }
  createMedia(record: NewMediaRecord) {
    return this.mutate((db) => {
      if (db.media.some((m) => m.bucket === record.bucket && m.path === record.path)) throw new RepositoryError("conflict");
      const media: Media = { id: randomUUID(), ...record, isPublic: record.bucket === "public-media", createdAt: now(), updatedAt: now() };
      db.media.push(media);
      return media;
    });
  }
  updateMediaMeta(id: string, meta: MediaMetaInput) {
    return this.mutate((db) => {
      const m = this.find(db.media, id);
      Object.assign(m, meta, { updatedAt: now() });
      return m;
    });
  }
  replaceMediaFile(id: string, record: Omit<NewMediaRecord, "alt" | "title">) {
    return this.mutate((db) => {
      const m = this.find(db.media, id);
      Object.assign(m, record, { isPublic: record.bucket === "public-media", updatedAt: now() });
      return m;
    });
  }
  deleteMedia(id: string) {
    return this.mutate((db) => {
      this.find(db.media, id);
      db.media = db.media.filter((m) => m.id !== id);
      for (const e of db.experiences) {
        e.mediaIds = e.mediaIds.filter((x) => x !== id);
        if (e.coverMediaId === id) e.coverMediaId = null;
      }
      for (const a of db.achievements) a.mediaIds = a.mediaIds.filter((x) => x !== id);
      if (db.settings.resumeMediaId === id) db.settings.resumeMediaId = null;
    });
  }
  async mediaUsage(id: string) {
    const db = await this.read();
    return {
      experiences: db.experiences.filter((e) => e.mediaIds.includes(id) || e.coverMediaId === id).length,
      achievements: db.achievements.filter((a) => a.mediaIds.includes(id)).length,
    };
  }

  // Journey ---------------------------------------------------------------------
  async listJourneyStops(scope: ListScope) {
    const db = await this.read();
    const published = new Set(db.experiences.filter((e) => e.status === "published").map((e) => e.id));
    return db.journey
      .filter((s) => scope === "admin" || s.isActive)
      .map((s) => (scope === "public" ? { ...s, experienceIds: s.experienceIds.filter((x) => published.has(x)) } : s))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }
  async getJourneyStop(id: string) {
    return (await this.read()).journey.find((s) => s.id === id) ?? null;
  }
  createJourneyStop(input: JourneyStopInput) {
    return this.mutate((db) => {
      const validExp = new Set(db.experiences.map((e) => e.id));
      const stop: JourneyStop = {
        id: randomUUID(),
        ...input,
        experienceIds: [...new Set(input.experienceIds)].filter((x) => validExp.has(x)),
        sortOrder: db.journey.reduce((m, s) => Math.max(m, s.sortOrder), -1) + 1,
        createdAt: now(),
        updatedAt: now(),
      };
      db.journey.push(stop);
      return stop;
    });
  }
  updateJourneyStop(id: string, input: JourneyStopInput) {
    return this.mutate((db) => {
      const s = this.find(db.journey, id);
      const validExp = new Set(db.experiences.map((e) => e.id));
      Object.assign(s, input, { experienceIds: [...new Set(input.experienceIds)].filter((x) => validExp.has(x)), updatedAt: now() });
      return s;
    });
  }
  deleteJourneyStop(id: string) {
    return this.mutate((db) => {
      this.find(db.journey, id);
      db.journey = db.journey.filter((s) => s.id !== id);
    });
  }
  reorderJourneyStops(orderedIds: string[]) {
    return this.mutate((db) => {
      orderedIds.forEach((id, index) => {
        const s = db.journey.find((x) => x.id === id);
        if (s) s.sortOrder = index;
      });
    });
  }

  // Settings & audit -------------------------------------------------------------
  async getSettings() {
    return (await this.read()).settings;
  }
  updateSettings(input: SettingsInput) {
    return this.mutate((db) => {
      db.settings = { ...db.settings, ...input, updatedAt: now() };
      return db.settings;
    });
  }
  addAudit(entry: AuditInput) {
    return this.mutate((db) => {
      db.audit.unshift({ id: randomUUID(), entity: entry.entity, entityId: entry.entityId, action: entry.action, summary: entry.summary, snapshot: entry.snapshot ?? null, createdAt: now() });
      db.audit = db.audit.slice(0, 500);
    });
  }
  async listAudit(limit: number, filter?: { entity: string; entityId: string }) {
    const db = await this.read();
    return db.audit.filter((a) => !filter || (a.entity === filter.entity && a.entityId === filter.entityId)).slice(0, limit);
  }
}

/** Stores demo uploads on the local filesystem, served by /api/demo-media/[bucket]/[...path]. */
export class DemoStorage implements MediaStorage {
  constructor(private dir: string) {}
  private resolve(bucket: string, p: string) {
    const root = path.resolve(this.dir, "uploads", bucket);
    const full = path.resolve(root, p);
    if (!full.startsWith(root + path.sep)) throw new RepositoryError("forbidden");
    return full;
  }
  async upload(bucket: NewMediaRecord["bucket"], p: string, bytes: Uint8Array) {
    const full = this.resolve(bucket, p);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, bytes);
  }
  async remove(bucket: NewMediaRecord["bucket"], p: string) {
    await fs.rm(this.resolve(bucket, p), { force: true });
  }
  publicUrl(bucket: NewMediaRecord["bucket"], p: string) {
    return `/api/demo-media/${bucket}/${p}`;
  }
  async signedUrl(bucket: NewMediaRecord["bucket"], p: string) {
    return this.publicUrl(bucket, p); // the route handler requires an admin session for private-media
  }
  async readFile(bucket: string, p: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(this.resolve(bucket, p));
    } catch {
      return null;
    }
  }
}
