import { getTranslations } from "next-intl/server";
import { adminContext, withMediaUrls } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { MediaLibrary } from "@/features/admin/components/media-library";

export const metadata = { title: "Media library" };

export default async function MediaPage() {
  const { repo, storage } = await adminContext();
  const t = await getTranslations("admin.media");
  const media = await withMediaUrls(await repo.listMedia("admin"), storage);
  const usageList = await Promise.all(media.map(async (m) => [m.id, await repo.mediaUsage(m.id)] as const));
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <MediaLibrary media={media} usage={Object.fromEntries(usageList)} />
    </>
  );
}
