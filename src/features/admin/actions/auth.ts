"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDataMode, getDemoCredentials } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";
import { createDemoToken, DEMO_COOKIE, DEMO_MAX_AGE_SECONDS, safeEqual } from "@/lib/auth/demo-session";
import { ADMIN_LOCALE_COOKIE } from "@/i18n/request";
import { isLocale } from "@/i18n/routing";

export type LoginState = { error: string | null };

// Best-effort throttle per client address (Supabase Auth applies its own rate limits as well).
const attempts = new Map<string, { count: number; first: number }>();
function throttled(key: string) {
  const nowMs = Date.now();
  const entry = attempts.get(key);
  if (!entry || nowMs - entry.first > 15 * 60_000) {
    attempts.set(key, { count: 1, first: nowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > 10;
}

const loginSchema = z.object({
  email: z.string().trim().max(320).optional().default(""),
  password: z.string().min(1).max(256),
});

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: form.get("email") ?? "", password: form.get("password") ?? "" });
  if (!parsed.success) return { error: "invalidCredentials" };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (throttled(ip)) return { error: "tooManyAttempts" };

  const mode = getDataMode();
  if (mode === "supabase") {
    const supabase = await createSessionClient();
    const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
    if (error) return { error: "invalidCredentials" };
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin !== true) {
      await supabase.auth.signOut();
      return { error: "notAdmin" };
    }
  } else if (mode === "demo") {
    const creds = getDemoCredentials();
    if (!creds) return { error: "demoNotConfigured" };
    if (!safeEqual(parsed.data.password, creds.password)) return { error: "invalidCredentials" };
    (await cookies()).set(DEMO_COOKIE, createDemoToken(creds.secret), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.DEMO_INSECURE_COOKIE !== "true",
      path: "/",
      maxAge: DEMO_MAX_AGE_SECONDS,
    });
  } else {
    return { error: "notConfigured" };
  }
  attempts.delete(ip);
  redirect("/admin");
}

export async function logout() {
  const mode = getDataMode();
  if (mode === "supabase") {
    const supabase = await createSessionClient();
    await supabase.auth.signOut();
  }
  (await cookies()).delete(DEMO_COOKIE);
  redirect("/admin/login");
}

export async function setAdminLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(ADMIN_LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
}
