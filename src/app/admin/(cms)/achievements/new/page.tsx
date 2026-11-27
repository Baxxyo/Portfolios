import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { AchievementForm } from "@/features/admin/components/achievement-form";
import { loadAchievementFormData } from "../form-data";

export const metadata = { title: "New achievement" };

export default async function NewAchievementPage() {
  const { repo, storage } = await adminContext();
  const t = await getTranslations("admin.achievements");
  return (
    <>
      <PageHeader title={t("new")} />
      <AchievementForm achievement={null} {...await loadAchievementFormData(repo, storage)} />
    </>
  );
}
