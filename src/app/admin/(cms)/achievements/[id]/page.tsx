import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { AchievementForm } from "@/features/admin/components/achievement-form";
import { loadAchievementFormData } from "../form-data";

export const metadata = { title: "Edit achievement" };

export default async function EditAchievementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { repo, storage } = await adminContext();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const achievement = await repo.getAchievement(id);
  if (!achievement) notFound();
  const t = await getTranslations("admin.achievements");
  return (
    <>
      <PageHeader title={t("edit")} subtitle={achievement.title.en || achievement.title.ar} />
      <AchievementForm key={achievement.updatedAt} achievement={achievement} {...await loadAchievementFormData(repo, storage)} />
    </>
  );
}
