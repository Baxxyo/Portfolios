import { getDataMode } from "@/lib/env";
import { getDemoStorage } from "@/lib/data";
import { getAdminSession } from "@/lib/auth/admin";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  pdf: "application/pdf",
};

/** Serves demo-mode uploads. private-media requires the admin session, mirroring the Supabase bucket policies. */
export async function GET(_req: Request, { params }: { params: Promise<{ bucket: string; path: string[] }> }) {
  if (getDataMode() !== "demo") return new Response("Not found", { status: 404 });
  const { bucket, path } = await params;
  if (bucket !== "public-media" && bucket !== "private-media") return new Response("Not found", { status: 404 });
  if (bucket === "private-media" && !(await getAdminSession())) return new Response("Forbidden", { status: 403 });
  const rel = path.join("/");
  const file = await getDemoStorage().readFile(bucket, rel);
  if (!file) return new Response("Not found", { status: 404 });
  const ext = rel.split(".").pop()?.toLowerCase() ?? "";
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": bucket === "public-media" ? "public, max-age=3600" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
