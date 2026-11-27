import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { SettingsForm } from "@/features/admin/components/settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.settings");
  const [settings, media] = await Promise.all([repo.getSettings(), repo.listMedia("admin")]);
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <SettingsForm key={settings.updatedAt} settings={settings} pdfs={media.filter((m) => m.kind === "pdf" && m.isPublic)} />
    </>
  );
}
