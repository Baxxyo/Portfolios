import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getDataMode } from "@/lib/env";
import { LoginForm } from "@/features/admin/components/login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getAdminSession()) redirect("/admin");
  const t = await getTranslations("admin.login");
  const mode = getDataMode();
  return (
    <div className="bg-starfield grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center text-sm font-semibold tracking-[0.3em] text-white">BADRYAH</p>
        <div className="admin-card p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-white">{t("title")}</h1>
          <p className="mt-1 text-sm text-mist">{t("subtitle")}</p>
          <LoginForm mode={mode} />
          {mode === "demo" && <p className="mt-6 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">{t("demoHint")}</p>}
          {mode === "unconfigured" && <p className="mt-6 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{t("errors.notConfigured")}</p>}
        </div>
      </div>
    </div>
  );
}
