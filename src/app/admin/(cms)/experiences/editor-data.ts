import "server-only";
import type { Repository, MediaStorage } from "@/lib/data/repository";
import { withMediaUrls } from "@/features/admin/data";
import { isGeocodingConfigured } from "@/lib/env";

export async function loadEditorData(repo: Repository, storage: MediaStorage) {
  const [types, locations, skills, media, experiences] = await Promise.all([
    repo.listTypes("admin"),
    repo.listLocations("admin"),
    repo.listSkills("admin"),
    repo.listMedia("admin"),
    repo.listExperiences("admin"),
  ]);
  return {
    types,
    locations,
    skills,
    media: await withMediaUrls(media, storage),
    geocoding: isGeocodingConfigured(),
    others: experiences.map((e) => ({ id: e.id, slug: e.slug, title: e.title })),
  };
}
