"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { MEDIA_RULES, mediaMetaSchema } from "@/lib/validation/entities";
import { RepositoryError } from "@/lib/data/repository";
import { revalidatePublicContent } from "@/lib/revalidate";
import { withMediaUrls } from "@/features/admin/data";
import { adminAction, ActionValidationError, idSchema, parseOrThrow } from "./result";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

/** Checks file signatures so a renamed file cannot pass as an image or PDF. SVG is rejected (script risk). */
export async function sniffMime(bytes: Uint8Array): Promise<string | null> {
  const b = bytes;
  const ascii = (start: number, len: number) => String.fromCharCode(...b.slice(start, start + len));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 3) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (ascii(4, 4) === "ftyp" && /avi[fs]/.test(ascii(8, 4))) return "image/avif";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  return null;
}

const dims = z.coerce.number().int().positive().max(20000).nullable().catch(null);

async function readUpload(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new ActionValidationError({ file: "required" });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = await sniffMime(bytes);
  const kind = mime === "application/pdf" ? "pdf" : mime ? "image" : null;
  if (!mime || !kind || !(MEDIA_RULES[kind].mimeTypes as readonly string[]).includes(mime)) {
    throw new ActionValidationError({ file: "fileType" });
  }
  if (bytes.byteLength > MEDIA_RULES[kind].maxBytes) throw new ActionValidationError({ file: "fileSize" });
  const visibility = form.get("visibility") === "private" ? "private" : "public";
  return {
    bytes,
    mime,
    kind: kind as "image" | "pdf",
    bucket: (visibility === "private" ? "private-media" : "public-media") as "public-media" | "private-media",
    width: kind === "image" ? dims.parse(form.get("width")) : null,
    height: kind === "image" ? dims.parse(form.get("height")) : null,
  };
}

function objectPath(mime: string) {
  const d = new Date();
  return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${EXT[mime]}`;
}

export async function uploadMedia(form: FormData) {
  return adminAction(async ({ repo, storage }) => {
    const upload = await readUpload(form);
    const meta = parseOrThrow(mediaMetaSchema, {
      alt: { en: String(form.get("altEn") ?? ""), ar: String(form.get("altAr") ?? "") },
      title: { en: String(form.get("titleEn") ?? ""), ar: String(form.get("titleAr") ?? "") },
    });
    const path = objectPath(upload.mime);
    await storage.upload(upload.bucket, path, upload.bytes, upload.mime);
    try {
      const media = await repo.createMedia({
        bucket: upload.bucket, path, kind: upload.kind, mimeType: upload.mime, sizeBytes: upload.bytes.byteLength,
        width: upload.width, height: upload.height, alt: meta.alt, title: meta.title,
      });
      await repo.addAudit({ entity: "media", entityId: media.id, action: "upload", summary: path });
      const [withUrl] = await withMediaUrls([media], storage);
      return withUrl;
    } catch (error) {
      await storage.remove(upload.bucket, path).catch(() => undefined); // avoid orphaned files
      throw error;
    }
  });
}

export async function replaceMedia(id: string, form: FormData) {
  return adminAction(async ({ repo, storage }) => {
    const existing = await repo.getMedia(parseOrThrow(idSchema, id));
    if (!existing) throw new RepositoryError("notFound");
    const upload = await readUpload(form);
    const bucket = existing.bucket as "public-media" | "private-media";
    const path = objectPath(upload.mime);
    await storage.upload(bucket, path, upload.bytes, upload.mime);
    await repo.replaceMediaFile(existing.id, {
      bucket, path, kind: upload.kind, mimeType: upload.mime, sizeBytes: upload.bytes.byteLength, width: upload.width, height: upload.height,
    });
    await storage.remove(bucket, existing.path).catch(() => undefined);
    await repo.addAudit({ entity: "media", entityId: existing.id, action: "replace", summary: path });
    revalidatePublicContent();
    return undefined;
  });
}

export async function updateMediaMeta(id: string, values: unknown) {
  return adminAction(async ({ repo }) => {
    await repo.updateMediaMeta(parseOrThrow(idSchema, id), parseOrThrow(mediaMetaSchema, values));
    revalidatePublicContent();
    return undefined;
  });
}

export async function deleteMedia(id: string) {
  return adminAction(async ({ repo, storage }) => {
    const existing = await repo.getMedia(parseOrThrow(idSchema, id));
    if (!existing) throw new RepositoryError("notFound");
    await repo.deleteMedia(existing.id);
    await storage.remove(existing.bucket as "public-media" | "private-media", existing.path).catch(() => undefined);
    await repo.addAudit({ entity: "media", entityId: existing.id, action: "delete", summary: existing.path });
    revalidatePublicContent();
    return undefined;
  });
}
