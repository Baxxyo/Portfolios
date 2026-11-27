import "server-only";
import { getDataMode, getDemoDataDir } from "@/lib/env";
import { DemoRepository, DemoStorage } from "./demo-repo";
import { RepositoryError, type MediaStorage, type Repository } from "./repository";
import { SupabaseRepository, SupabaseStorage } from "./supabase-repo";
import { createSessionClient, getAnonClient } from "@/lib/supabase/server";

let demoRepo: DemoRepository | null = null;
let demoStorage: DemoStorage | null = null;

export function getDemoRepo() {
  demoRepo ??= new DemoRepository(getDemoDataDir());
  return demoRepo;
}
export function getDemoStorage() {
  demoStorage ??= new DemoStorage(getDemoDataDir());
  return demoStorage;
}

/** Repository for public pages: anon access, published content only. Returns null when nothing is configured. */
export function getPublicRepository(): { repo: Repository; storage: MediaStorage } | null {
  const mode = getDataMode();
  if (mode === "supabase") {
    const client = getAnonClient();
    return { repo: new SupabaseRepository(client), storage: new SupabaseStorage(client) };
  }
  if (mode === "demo") return { repo: getDemoRepo(), storage: getDemoStorage() };
  return null;
}

/**
 * Repository bound to the signed-in admin. Only call after `requireAdmin()` (src/lib/auth/admin.ts).
 * In Supabase mode every query runs with the admin's JWT so RLS is enforced at the database too.
 */
export async function getAdminRepository(): Promise<{ repo: Repository; storage: MediaStorage }> {
  const mode = getDataMode();
  if (mode === "supabase") {
    const client = await createSessionClient();
    return { repo: new SupabaseRepository(client), storage: new SupabaseStorage(client) };
  }
  if (mode === "demo") return { repo: getDemoRepo(), storage: getDemoStorage() };
  throw new RepositoryError("unavailable", "No data source configured");
}
