"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { FileText, Lock } from "lucide-react";
import type { Media } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/** Multi-select grid over the media library; returns ordered ids. */
export function MediaPicker({ media, value, onChange, label }: { media: Media[]; value: string[]; onChange: (ids: string[]) => void; label: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("admin.experiences");
  if (!media.length) return <p className="text-sm text-mist">{t("noMedia")}</p>;
  return (
    <div role="group" aria-label={label} className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {media.map((m) => {
        const selected = value.includes(m.id);
        const name = pickWithFallback(m.title, locale) || m.path.split("/").pop();
        return (
          <label
            key={m.id}
            className={cn(
              "relative block aspect-square cursor-pointer overflow-hidden rounded-lg border-2 transition",
              selected ? "border-violet" : "border-transparent hover:border-line-strong",
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={selected}
              onChange={() => onChange(selected ? value.filter((v) => v !== m.id) : [...value, m.id])}
              aria-label={name}
            />
            {m.kind === "image" && m.url ? (
              <Image src={m.url} alt="" fill sizes="120px" className="object-cover" unoptimized={!m.isPublic} />
            ) : (
              <span className="grid h-full place-items-center bg-navy text-mist">
                <FileText className="h-6 w-6" aria-hidden />
              </span>
            )}
            {!m.isPublic && (
              <span className="absolute start-1 top-1 rounded bg-midnight/80 p-1">
                <Lock className="h-3 w-3 text-warning" aria-hidden />
              </span>
            )}
            {selected && (
              <span className="absolute end-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-violet text-[10px] font-bold text-white">
                {value.indexOf(m.id) + 1}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
