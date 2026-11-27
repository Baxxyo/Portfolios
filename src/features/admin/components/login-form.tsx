"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { login, type LoginState } from "@/features/admin/actions/auth";
import { Button } from "@/components/ui/button";
import type { DataMode } from "@/lib/env";

export function LoginForm({ mode }: { mode: DataMode }) {
  const t = useTranslations("admin.login");
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null });
  return (
    <form action={action} className="mt-6 space-y-4" noValidate>
      {mode === "supabase" && (
        <div>
          <label htmlFor="email" className="admin-label">
            {t("email")}
          </label>
          <input id="email" name="email" type="email" autoComplete="username" required dir="ltr" className="admin-input" />
        </div>
      )}
      <div>
        <label htmlFor="password" className="admin-label">
          {t("password")}
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" className="admin-input" />
      </div>
      {state.error && (
        <p role="alert" className="admin-error">
          {t(`errors.${state.error}` as "errors.invalidCredentials")}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending || mode === "unconfigured"}>
        {t("submit")}
      </Button>
    </form>
  );
}
