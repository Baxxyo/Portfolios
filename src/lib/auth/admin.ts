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
 * Supabase mode verifies the session JWT (getClaims) and checks `public.is_admin()` in the database.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const mode = getDataMode();
  if (mode === "supabase") {
    const supabase = await createSessionClient();
    // getClaims verifies the JWT signature (locally with the project's signing keys when available), which
    // saves a round trip to the Auth server on every request; is_admin() is then checked in the database.
    const { data, error } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    if (error || !sub) return null;
    const { data: isAdmin, error: rpcError } = await supabase.rpc("is_admin");
    if (rpcError || isAdmin !== true) return null;
    const email = typeof data.claims.email === "string" ? data.claims.email : null;
    return { userId: sub, email, mode };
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
