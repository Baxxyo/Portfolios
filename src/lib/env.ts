import "server-only";

/**
 * Runtime configuration. The app runs in one of two data modes:
 * - "supabase": NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set.
 * - "demo": DEMO_MODE=true and Supabase is not configured. Data lives in a local JSON file.
 *   Demo mode is refused on Vercel production deployments.
 * If neither is configured the public site renders empty states and the admin explains what is missing.
 */
export type DataMode = "supabase" | "demo" | "unconfigured";

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    new URL(url);
  } catch {
    return null;
  }
  return { url, anonKey };
}

export function isDemoAllowed(): boolean {
  if (process.env.DEMO_MODE !== "true") return false;
  if (process.env.VERCEL_ENV === "production") return false;
  return true;
}

export function getDataMode(): DataMode {
  if (getSupabaseConfig()) return "supabase";
  if (isDemoAllowed()) return "demo";
  return "unconfigured";
}

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getDemoDataDir(): string {
  return process.env.DEMO_DATA_DIR?.trim() || ".demo-data";
}

export function getDemoCredentials(): { password: string; secret: string } | null {
  const password = process.env.DEMO_ADMIN_PASSWORD;
  if (!password || password.length < 8) return null;
  const secret = process.env.DEMO_SESSION_SECRET || `demo-only:${password}`;
  return { password, secret };
}

export function isGeocodingConfigured(): boolean {
  return Boolean(process.env.MAPBOX_ACCESS_TOKEN?.trim());
}
