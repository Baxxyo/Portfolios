"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FileText, Lock, Pencil, RefreshCw, Trash2, Upload } from "lucide-react";
import type { Media } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { MEDIA_RULES } from "@/lib/validation/entities";
import { formatBytes } from "@/lib/format";
import { deleteMedia, replaceMedia, updateMediaMeta, uploadMedia } from "@/features/admin/actions/media";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "./confirm-button";
import { useErrorText } from "./fields";
import { useFeedback } from "./feedback";

export const ACCEPT = [...MEDIA_RULES.image.mimeTypes, ...MEDIA_RULES.pdf.mimeTypes].join(",");

export function clientCheck(file: File): string | null {
  const isPdf = file.type === "application/pdf";
  const rule = isPdf ? MEDIA_RULES.pdf : MEDIA_RULES.image;
  if (!(rule.mimeTypes as readonly string[]).includes(file.type)) return "fileType";
  if (file.size > rule.maxBytes) return "fileSize";
  return null;
}

export async function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

export function MediaLibrary({ media, usage }: { media: Media[]; usage: Record<string, { experiences: number; achievements: number }> }) {
  const t = useTranslations("admin.media");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const feedback = useFeedback();
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const [fileError, setFileError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Media | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const onUpload = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file");
    if (!(file instanceof File) || !file.size) return setFileError("required");
    const err = clientCheck(file);
    if (err) return setFileError(err);
    setFileError(null);
    start(async () => {
      const size = await imageSize(file);
      if (size) {
        fd.set("width", String(size.width));
        fd.set("height", String(size.height));
      }
      const r = await uploadMedia(fd);
      if (!r.ok) {
        if (r.fieldErrors?.file) setFileError(r.fieldErrors.file);
        return feedback.error(r.error);
      }
      formRef.current?.reset();
      feedback.success(t("uploaded"));
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <form ref={formRef} onSubmit={onUpload} className="admin-card grid gap-4 p-5 md:grid-cols-2" noValidate>
        <div className="md:col-span-2">
          <label htmlFor="media-file" className="admin-label">
            {t("chooseFile")}
          </label>
          <input id="media-file" name="file" type="file" accept={ACCEPT} className="admin-input file:me-3 file:rounded-md file:border-0 file:bg-violet/20 file:px-3 file:py-1 file:text-white" aria-invalid={Boolean(fileError)} />
          <p className="admin-help">{t("dropHint")}</p>
          {fileError && (
            <p className="admin-error" role="alert">
              {errorText(fileError)}
            </p>
          )}
        </div>
        <fieldset className="md:col-span-2">
          <legend className="admin-label">{t("visibility")}</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-start gap-2">
              <input type="radio" name="visibility" value="public" defaultChecked className="mt-1 accent-violet" />
              <span>
                {t("public")}
                <span className="admin-help block">{t("publicHelp")}</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="visibility" value="private" className="mt-1 accent-violet" />
              <span>
                {t("private")}
                <span className="admin-help block">{t("privateHelp")}</span>
              </span>
            </label>
          </div>
        </fieldset>
        <div>
          <label className="admin-label" htmlFor="altEn">
            {t("alt")} (EN)
          </label>
          <input id="altEn" name="altEn" className="admin-input" />
        </div>
        <div>
          <label className="admin-label" htmlFor="altAr">
            {t("alt")} (AR)
          </label>
          <input id="altAr" name="altAr" dir="rtl" className="admin-input" />
        </div>
        <div>
          <label className="admin-label" htmlFor="titleEn">
            {t("fileTitle")} (EN)
          </label>
          <input id="titleEn" name="titleEn" className="admin-input" />
        </div>
        <div>
          <label className="admin-label" htmlFor="titleAr">
            {t("fileTitle")} (AR)
          </label>
          <input id="titleAr" name="titleAr" dir="rtl" className="admin-input" />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={pending}>
            <Upload className="h-4 w-4" aria-hidden />
            {pending ? t("uploading") : t("upload")}
          </Button>
        </div>
      </form>

      {media.length === 0 ? (
        <p className="admin-card p-8 text-center text-sm text-mist">{t("empty")}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((m) => {
            const u = usage[m.id] ?? { experiences: 0, achievements: 0 };
            return (
              <li key={m.id} className="admin-card overflow-hidden">
                <div className="relative aspect-video bg-navy">
                  {m.kind === "image" && m.url ? (
                    <Image src={m.url} alt={pickWithFallback(m.alt, locale)} fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover" unoptimized={!m.isPublic} />
                  ) : (
                    <a href={m.url ?? "#"} target="_blank" rel="noopener noreferrer" className="grid h-full place-items-center text-mist hover:text-white">
                      <FileText className="h-10 w-10" aria-hidden />
                      <span className="sr-only">PDF</span>
                    </a>
                  )}
                </div>
                <div className="space-y-2 p-4">
                  <p className="truncate text-sm text-white">{pickWithFallback(m.title, locale) || m.path.split("/").pop()}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={m.isPublic ? "success" : "warning"}>
                      {!m.isPublic && <Lock className="h-3 w-3" aria-hidden />}
                      {m.isPublic ? t("public") : t("private")}
                    </Badge>
                    <Badge>{m.mimeType.replace("image/", "").replace("application/", "").toUpperCase()}</Badge>
                    <Badge>{formatBytes(m.sizeBytes)}</Badge>
                    {m.kind === "image" && (!m.alt.en || !m.alt.ar) && <Badge tone="warning">{t("alt")}: {tc("missing")}</Badge>}
                  </div>
                  <p className="text-xs text-mist">{t("usage", u)}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(m)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                      {tc("edit")}
                    </Button>
                    <ReplaceButton media={m} />
                    <ConfirmButton
                      variant="danger"
                      message={u.experiences + u.achievements > 0 ? `${t("deleteInUse")} ${tc("confirmDelete")}` : tc("confirmDelete")}
                      confirmLabel={tc("delete")}
                      ariaLabel={tc("delete")}
                      onConfirm={async () => {
                        const r = await deleteMedia(m.id);
                        if (!r.ok) return feedback.error(r.error);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </ConfirmButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <MetaDialog media={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ReplaceButton({ media }: { media: Media }) {
  const t = useTranslations("admin.media");
  const router = useRouter();
  const feedback = useFeedback();
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const err = clientCheck(file);
          if (err) return feedback.error(errorText(err) ?? err);
          start(async () => {
            const fd = new FormData();
            fd.set("file", file);
            const size = await imageSize(file);
            if (size) {
              fd.set("width", String(size.width));
              fd.set("height", String(size.height));
            }
            const r = await replaceMedia(media.id, fd);
            if (!r.ok) return feedback.error(r.fieldErrors?.file ? errorText(r.fieldErrors.file) ?? r.error : r.error);
            feedback.success(t("uploaded"));
            router.refresh();
          });
          e.target.value = "";
        }}
      />
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => input.current?.click()}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        {t("replace")}
      </Button>
    </>
  );
}

function MetaDialog({ media, onClose }: { media: Media; onClose: () => void }) {
  const t = useTranslations("admin.media");
  const tc = useTranslations("admin.common");
  const router = useRouter();
  const feedback = useFeedback();
  const id = useId();
  const [pending, start] = useTransition();
  const [alt, setAlt] = useState(media.alt);
  const [title, setTitle] = useState(media.title);
  return (
    <Dialog open onClose={onClose} labelledBy={id} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await updateMediaMeta(media.id, { alt, title });
            if (!r.ok) return feedback.error(r.error);
            feedback.success(tc("saved"));
            onClose();
            router.refresh();
          });
        }}
      >
        <h2 id={id} className="text-lg font-semibold text-white">
          {tc("edit")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["en", "ar"] as const).map((l) => (
            <div key={`alt-${l}`}>
              <label className="admin-label" htmlFor={`meta-alt-${l}`}>
                {t("alt")} ({l.toUpperCase()})
              </label>
              <input id={`meta-alt-${l}`} dir={l === "ar" ? "rtl" : "ltr"} className="admin-input" value={alt[l]} onChange={(e) => setAlt({ ...alt, [l]: e.target.value })} />
            </div>
          ))}
          {(["en", "ar"] as const).map((l) => (
            <div key={`title-${l}`}>
              <label className="admin-label" htmlFor={`meta-title-${l}`}>
                {t("fileTitle")} ({l.toUpperCase()})
              </label>
              <input id={`meta-title-${l}`} dir={l === "ar" ? "rtl" : "ltr"} className="admin-input" value={title[l]} onChange={(e) => setTitle({ ...title, [l]: e.target.value })} />
            </div>
          ))}
        </div>
        <p className="admin-help">{t("altHelp")}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {tc("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
