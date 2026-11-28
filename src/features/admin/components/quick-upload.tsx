"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import type { Media } from "@/lib/domain/types";
import { uploadMedia } from "@/features/admin/actions/media";
import { Button } from "@/components/ui/button";
import { ACCEPT, clientCheck, imageSize } from "./media-library";
import { useErrorText } from "./fields";
import { useFeedback } from "./feedback";

/**
 * Uploads one or more files straight from an editor (public visibility) and hands each new media item back,
 * so it can be selected without leaving the form. The Media library stays available for full management.
 */
export function QuickUpload({ onUploaded, label, imagesOnly = false }: { onUploaded: (media: Media) => void; label: string; imagesOnly?: boolean }) {
  const t = useTranslations("admin.media");
  const feedback = useFeedback();
  const errorText = useErrorText();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files];
    setError(null);
    start(async () => {
      for (const file of list) {
        const problem = clientCheck(file) ?? (imagesOnly && !file.type.startsWith("image/") ? "fileType" : null);
        if (problem) {
          setError(problem);
          continue;
        }
        const fd = new FormData();
        fd.set("file", file);
        fd.set("visibility", "public");
        fd.set("titleEn", file.name.replace(/\.[^.]+$/, "").slice(0, 120));
        const size = await imageSize(file);
        if (size) {
          fd.set("width", String(size.width));
          fd.set("height", String(size.height));
        }
        const r = await uploadMedia(fd);
        if (!r.ok) {
          setError(r.fieldErrors?.file ?? null);
          feedback.error(r.error);
          continue;
        }
        onUploaded(r.data);
      }
      if (inputRef.current) inputRef.current.value = "";
    });
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept={imagesOnly ? ACCEPT.split(",").filter((m) => m.startsWith("image/")).join(",") : ACCEPT}
        className="sr-only"
        onChange={(e) => onFiles(e.target.files)}
      />
      <Button variant="secondary" size="sm" disabled={pending} onClick={() => inputRef.current?.click()}>
        <Upload className="h-4 w-4" aria-hidden />
        {pending ? t("uploading") : label}
      </Button>
      {error && (
        <p className="admin-error" role="alert">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
