import type {
  Achievement,
  AchievementView,
  Experience,
  ExperienceType,
  ExperienceView,
  JourneyStop,
  JourneyStopView,
  Location,
  Media,
  Skill,
} from "@/lib/domain/types";

export type ViewContext = {
  types: ExperienceType[];
  locations: Location[];
  skills: Skill[];
  media: Media[];
  experiences: Experience[];
};

/** Resolves relations for experiences using already-loaded (and already access-filtered) collections. */
export function buildExperienceViews(ctx: ViewContext, list: Experience[] = ctx.experiences): ExperienceView[] {
  const types = new Map(ctx.types.map((t) => [t.id, t]));
  const locations = new Map(ctx.locations.map((l) => [l.id, l]));
  const skills = new Map(ctx.skills.map((s) => [s.id, s]));
  const media = new Map(ctx.media.map((m) => [m.id, m]));
  const experiences = new Map(ctx.experiences.map((e) => [e.id, e]));
  return list.map((e) => ({
    ...e,
    type: types.get(e.typeId) ?? null,
    location: e.locationId ? locations.get(e.locationId) ?? null : null,
    skills: e.skillIds.map((id) => skills.get(id)).filter((s): s is Skill => Boolean(s)),
    media: e.mediaIds.map((id) => media.get(id)).filter((m): m is Media => Boolean(m)),
    cover: e.coverMediaId ? media.get(e.coverMediaId) ?? null : null,
    customMedia: (types.get(e.typeId)?.fields ?? [])
      .filter((f) => f.kind === "file" && typeof e.customData[f.key] === "string")
      .map((f) => media.get(e.customData[f.key] as string))
      .filter((m): m is Media => Boolean(m)),
    related: e.relatedIds
      .map((id) => experiences.get(id))
      .filter((r): r is Experience => Boolean(r))
      .map((r) => ({ id: r.id, slug: r.slug, title: r.title, summary: r.summary })),
  }));
}

export function buildAchievementViews(achievements: Achievement[], media: Media[], experiences: Experience[]): AchievementView[] {
  const mediaMap = new Map(media.map((m) => [m.id, m]));
  const expMap = new Map(experiences.map((e) => [e.id, e]));
  return achievements.map((a) => {
    const exp = a.experienceId ? expMap.get(a.experienceId) : undefined;
    return {
      ...a,
      media: a.mediaIds.map((id) => mediaMap.get(id)).filter((m): m is Media => Boolean(m)),
      experience: exp ? { id: exp.id, slug: exp.slug, title: exp.title } : null,
    };
  });
}

export function buildJourneyViews(stops: JourneyStop[], views: ExperienceView[], locations: Location[]): JourneyStopView[] {
  const byId = new Map(views.map((v) => [v.id, v]));
  const locs = new Map(locations.map((l) => [l.id, l]));
  return stops.map((s) => {
    const experiences = s.experienceIds
      .map((id) => byId.get(id))
      .filter((v): v is ExperienceView => Boolean(v))
      .map((v) => ({ id: v.id, slug: v.slug, title: v.title, summary: v.summary, location: v.location, type: v.type }));
    const location = (s.locationId ? locs.get(s.locationId) : null) ?? experiences.find((e) => e.location?.latitude != null)?.location ?? null;
    return { ...s, location, experiences };
  });
}

export function hasCoordinates(l: Location | null | undefined): l is Location & { latitude: number; longitude: number } {
  return Boolean(l && l.latitude != null && l.longitude != null);
}
