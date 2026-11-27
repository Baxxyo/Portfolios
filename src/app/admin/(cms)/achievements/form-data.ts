import "server-only";
import type { MediaStorage, Repository } from "@/lib/data/repository";
import { withMediaUrls } from "@/features/admin/data";

export async function loadAchievementFormData(repo: Repository, storage: MediaStorage) {
  const [experiences, media] = await Promise.all([repo.listExperiences("admin"), repo.listMedia("admin")]);
  return { experiences: experiences.map((e) => ({ id: e.id, slug: e.slug, title: e.title })), media: await withMediaUrls(media, storage) };
}
