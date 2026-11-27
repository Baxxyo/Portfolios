import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/lib/env";

/** Session-bound client for the CMS. Uses the anon key + the admin's auth cookies; RLS applies. */
export async function createSessionClient(): Promise<SupabaseClient> {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  const store = await cookies();
  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Stateless anon client for public, cacheable reads. Never carries a user session. */
let anonClient: SupabaseClient | null = null;
export function getAnonClient(): SupabaseClient {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  anonClient ??= createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return anonClient;
}
