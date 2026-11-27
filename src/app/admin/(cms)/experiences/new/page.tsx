import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { ExperienceForm } from "@/features/admin/components/experience-form";
import { loadEditorData } from "../editor-data";

export const metadata = { title: "New experience" };

export default async function NewExperiencePage() {
  const { repo, storage } = await adminContext();
  const t = await getTranslations("admin.experiences");
  const data = await loadEditorData(repo, storage);
  return (
    <>
      <PageHeader title={t("new")} />
      <ExperienceForm experience={null} history={[]} {...data} />
    </>
  );
}
