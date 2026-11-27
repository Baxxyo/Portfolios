import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { TypeForm } from "@/features/admin/components/type-form";

export const metadata = { title: "Edit type" };

export default async function EditTypePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { repo } = await adminContext();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const type = await repo.getType(id);
  if (!type) notFound();
  const usage = (await repo.listExperiences("admin")).filter((e) => e.typeId === id).length;
  const t = await getTranslations("admin.types");
  return (
    <>
      <PageHeader title={t("edit")} subtitle={type.name.en} />
      <TypeForm key={type.updatedAt} type={type} usage={usage} />
    </>
  );
}
