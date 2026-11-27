import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { ExperienceList } from "@/features/admin/components/experience-list";
import { buttonClasses } from "@/components/ui/button";

export const metadata = { title: "Experiences" };

export default async function ExperiencesAdminPage() {
  const { repo } = await adminContext();
  const t = await getTranslations("admin.experiences");
  const [experiences, types] = await Promise.all([repo.listExperiences("admin"), repo.listTypes("admin")]);
  experiences.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <NextLink href="/admin/experiences/new" className={buttonClasses("primary", "sm")}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("new")}
          </NextLink>
        }
      />
      <ExperienceList experiences={experiences} types={types} />
    </>
  );
}
