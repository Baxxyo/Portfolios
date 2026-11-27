import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { SkillManager } from "@/features/admin/components/skill-manager";

export const metadata = { title: "Skills" };

export default async function SkillsAdminPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.skills");
  const [skills, experiences] = await Promise.all([repo.listSkills("admin"), repo.listExperiences("admin")]);
  const usage: Record<string, number> = {};
  for (const e of experiences) for (const id of e.skillIds) usage[id] = (usage[id] ?? 0) + 1;
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <SkillManager skills={skills} usage={usage} />
    </>
  );
}
