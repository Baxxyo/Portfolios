import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDataMode, getDemoCredentials } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";
import { RepositoryError } from "@/lib/data/repository";
import { DEMO_COOKIE, verifyDemoToken } from "./demo-session";

export type AdminSession = { userId: string; email: string | null; mode: "supabase" | "demo" };

/**
 * Resolves the current admin from the request. Never trusts client-supplied ids or flags:
 * Supabase mode validates the JWT with the Auth server (getUser) and checks `public.is_admin()` in the database.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const mode = getDataMode();
  if (mode === "supabase") {
    const supabase = await createSessionClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin");
    if (rpcError || isAdmin !== true) return null;
    return { userId: data.user.id, email: data.user.email ?? null, mode };
  }
  if (mode === "demo") {
    const creds = getDemoCredentials();
    if (!creds) return null;
    const token = (await cookies()).get(DEMO_COOKIE)?.value;
    return verifyDemoToken(token, creds.secret) ? { userId: "demo-admin", email: null, mode } : null;
  }
  return null;
});

/** For admin pages and layouts: redirects anonymous visitors to the login page. */
export async function requireAdminPage(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new RepositoryError("forbidden", "Admin authorization required");
  return session;
}
