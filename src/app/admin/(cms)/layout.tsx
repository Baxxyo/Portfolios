import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { requireAdminPage } from "@/lib/auth/admin";
import { getDataMode } from "@/lib/env";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default async function CmsLayout({ children }: { children: ReactNode }) {
  await requireAdminPage();
  const t = await getTranslations("admin.common");
  const mode = getDataMode();
  return <AdminShell banner={mode === "demo" ? { tone: "warning", text: t("demoBanner") } : undefined}>{children}</AdminShell>;
}
