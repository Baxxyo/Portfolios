import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { ExperienceForm } from "@/features/admin/components/experience-form";
import { loadEditorData } from "../editor-data";

export const metadata = { title: "Edit experience" };

export default async function EditExperiencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { repo, storage } = await adminContext();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const experience = await repo.getExperience(id);
  if (!experience) notFound();
  const t = await getTranslations("admin.experiences");
  const [data, history] = await Promise.all([loadEditorData(repo, storage), repo.listAudit(20, { entity: "experience", entityId: id })]);
  return (
    <>
      <PageHeader title={t("edit")} subtitle={experience.title.en || experience.title.ar} />
      <ExperienceForm key={experience.updatedAt} experience={experience} history={history} {...data} />
    </>
  );
}
