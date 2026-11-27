import "server-only";
import { unstable_cache } from "next/cache";
import type {
  AchievementView,
  ExperienceType,
  ExperienceView,
  JourneyStopView,
  Media,
  SiteSettings,
  Skill,
} from "@/lib/domain/types";
import { emptyLocalized } from "@/lib/domain/types";
import { getPublicRepository } from "./index";
import { buildAchievementViews, buildExperienceViews, buildJourneyViews } from "./views";

export const PUBLIC_CONTENT_TAG = "public-content";

export type PublicBundle = {
  configured: boolean;
  settings: SiteSettings;
  types: ExperienceType[];
  experiences: ExperienceView[];
  achievements: AchievementView[];
  skills: (Skill & { experienceCount: number })[];
  journey: JourneyStopView[];
  resume: Media | null;
};

function emptyBundle(): PublicBundle {
  return {
    configured: false,
    settings: {
      ownerName: { en: "BADRYAH", ar: "BADRYAH" },
      tagline: emptyLocalized(),
      headline: emptyLocalized(),
      bio: emptyLocalized(),
      contactIntro: emptyLocalized(),
      contactEmail: null,
      socialLinks: [],
      seoDescription: emptyLocalized(),
      resumeMediaId: null,
      updatedAt: new Date(0).toISOString(),
    },
    types: [],
    experiences: [],
    achievements: [],
    skills: [],
    journey: [],
    resume: null,
  };
}

async function loadBundle(): Promise<PublicBundle> {
  const source = getPublicRepository();
  if (!source) return emptyBundle();
  const { repo, storage } = source;
  // Every list call uses scope "public": published / active / public rows only, filtered by the data source.
  const [settings, types, locations, skills, mediaRaw, experiences, achievements, stops] = await Promise.all([
    repo.getSettings(),
    repo.listTypes("public"),
    repo.listLocations("public"),
    repo.listSkills("public"),
    repo.listMedia("public"),
    repo.listExperiences("public"),
    repo.listAchievements("public"),
    repo.listJourneyStops("public"),
  ]);
  const media = mediaRaw.filter((m) => m.isPublic).map((m) => ({ ...m, url: storage.publicUrl(m.bucket as "public-media", m.path) }));
  const published = experiences.filter((e) => e.status === "published");
  const views = buildExperienceViews({ types, locations, skills, media, experiences: published });
  const skillCounts = new Map<string, number>();
  for (const v of views) for (const s of v.skills) skillCounts.set(s.id, (skillCounts.get(s.id) ?? 0) + 1);
  return {
    configured: true,
    settings,
    types,
    experiences: views.sort(
      (a, b) => a.sortOrder - b.sortOrder || (b.startDate ?? "").localeCompare(a.startDate ?? "") || a.slug.localeCompare(b.slug),
    ),
    achievements: buildAchievementViews(achievements.filter((a) => a.status === "published"), media, published),
    skills: skills.map((s) => ({ ...s, experienceCount: skillCounts.get(s.id) ?? 0 })),
    journey: buildJourneyViews(stops, views, locations),
    resume: settings.resumeMediaId ? media.find((m) => m.id === settings.resumeMediaId) ?? null : null,
  };
}

/**
 * All public content, cached and tagged. Admin mutations call `revalidatePublicContent()` so publishing,
 * unpublishing or editing published content refreshes every public page, map pin and journey stop.
 */
export const getPublicBundle = unstable_cache(loadBundle, ["public-bundle-v1"], {
  tags: [PUBLIC_CONTENT_TAG],
  revalidate: 3600,
});

export async function getPublishedExperience(slug: string): Promise<ExperienceView | null> {
  const bundle = await getPublicBundle();
  return bundle.experiences.find((e) => e.slug === slug) ?? null;
}
