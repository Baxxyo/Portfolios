import { createHmac, timingSafeEqual } from "node:crypto";

/** Minimal signed-cookie session for local demo mode only. Supabase Auth is used in production. */
export const DEMO_COOKIE = "badryah_demo_admin";
const MAX_AGE_SECONDS = 60 * 60 * 8;

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

export function createDemoToken(secret: string, nowMs = Date.now()): string {
  const payload = b64(JSON.stringify({ sub: "demo-admin", exp: Math.floor(nowMs / 1000) + MAX_AGE_SECONDS }));
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyDemoToken(token: string | undefined, secret: string, nowMs = Date.now()): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { sub?: string; exp?: number };
    return data.sub === "demo-admin" && typeof data.exp === "number" && data.exp * 1000 > nowMs;
  } catch {
    return false;
  }
}

export function safeEqual(a: string, b: string): boolean {
  const ha = createHmac("sha256", "cmp").update(a).digest();
  const hb = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const DEMO_MAX_AGE_SECONDS = MAX_AGE_SECONDS;
