import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ExperienceView } from "@/lib/domain/types";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { formatRange } from "@/lib/format";
import { DynamicIcon } from "@/components/ui/icon";
import { typeStyle } from "./style";

export function ExperienceCard({ experience, locale, priority = false }: { experience: ExperienceView; locale: Locale; priority?: boolean }) {
  const t = useTranslations("common");
  const style = typeStyle(experience.type);
  const dates = formatRange(experience.startDate, experience.endDate, experience.isCurrent, locale, t("present"));
  const place = experience.location ? pick(experience.location.city, locale) || pick(experience.location.name, locale) : "";
  const title = pickWithFallback(experience.title, locale);
  return (
    <article className="group relative h-full">
      <div className={`absolute -inset-px rounded-[1.3rem] bg-gradient-to-br ${style.ring} opacity-40 transition-opacity duration-500 group-hover:opacity-100`} aria-hidden />
      <div className="relative flex h-full flex-col overflow-hidden rounded-[1.25rem] bg-abyss">
        {experience.cover?.url && experience.cover.kind === "image" ? (
          <div className="relative aspect-[16/9] overflow-hidden">
            <Image
              src={experience.cover.url}
              alt={pick(experience.cover.alt, locale)}
              fill
              priority={priority}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-abyss via-abyss/10 to-transparent" />
          </div>
        ) : (
          <div className="relative h-24 overflow-hidden" aria-hidden>
            <div className="grid-fade absolute inset-0 opacity-60" />
            <div className="absolute -top-10 start-6 h-32 w-32 rounded-full blur-3xl" style={{ background: style.glow }} />
          </div>
        )}
        <div className="flex flex-1 flex-col gap-3 p-5 pt-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {experience.type && (
              <span className={`inline-flex items-center gap-1.5 font-medium ${style.label}`} style={style.color ? { color: style.color } : undefined}>
                <DynamicIcon name={experience.type.icon} className="h-3.5 w-3.5" />
                {pickWithFallback(experience.type.name, locale)}
              </span>
            )}
            {dates && <span className="text-mist">· {dates}</span>}
          </div>
          <h3 className="font-display text-lg font-semibold leading-snug text-white">
            <Link href={`/experiences/${experience.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {title}
            </Link>
          </h3>
          {pick(experience.summary, locale) && <p className="line-clamp-3 text-sm leading-relaxed text-silver/75">{pick(experience.summary, locale)}</p>}
          <div className="mt-auto flex items-center justify-between pt-2 text-xs text-mist">
            {place ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {place}
              </span>
            ) : (
              <span />
            )}
            <ArrowUpRight className="h-4 w-4 text-silver/50 transition group-hover:text-cyan rtl:-scale-x-100" aria-hidden />
          </div>
        </div>
      </div>
    </article>
  );
}
