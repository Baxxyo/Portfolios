import "server-only";
import { requireAdminPage } from "@/lib/auth/admin";
import { getAdminRepository } from "@/lib/data";
import type { MediaStorage } from "@/lib/data/repository";
import type { Media } from "@/lib/domain/types";

/** Authorizes the admin, then returns the session-bound repository. Use at the top of every admin page. */
export async function adminContext() {
  const session = await requireAdminPage();
  const { repo, storage } = await getAdminRepository();
  return { session, repo, storage };
}

/** Public files get their public URL; private files get a short-lived signed URL for the CMS only. */
export async function withMediaUrls(media: Media[], storage: MediaStorage): Promise<Media[]> {
  return Promise.all(
    media.map(async (m) => ({
      ...m,
      url: m.isPublic
        ? storage.publicUrl(m.bucket as "public-media", m.path)
        : await storage.signedUrl(m.bucket as "private-media", m.path, 3600),
    })),
  );
}
