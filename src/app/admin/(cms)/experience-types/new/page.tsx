import { getTranslations } from "next-intl/server";
import { adminContext } from "@/features/admin/data";
import { PageHeader } from "@/features/admin/components/fields";
import { TypeForm } from "@/features/admin/components/type-form";

export const metadata = { title: "New type" };

export default async function NewTypePage() {
  await adminContext();
  const t = await getTranslations("admin.types");
  return (
    <>
      <PageHeader title={t("new")} subtitle={t("subtitle")} />
      <TypeForm type={null} usage={0} />
    </>
  );
}
