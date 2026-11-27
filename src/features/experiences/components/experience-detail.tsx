import Image from "next/image";
import { useTranslations } from "next-intl";
import { Building2, CalendarDays, ExternalLink, FileText, MapPin, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ExperienceView } from "@/lib/domain/types";
import { pick, pickWithFallback } from "@/lib/domain/types";
import { formatRange } from "@/lib/format";
import { DynamicIcon } from "@/components/ui/icon";
import { CustomFieldsDisplay } from "./custom-fields-display";
import { typeStyle } from "./style";

/**
 * Full experience presentation shared by the public page, the admin preview and the map side panel (compact).
 * Every block is omitted when its data is empty — nothing is shown that the admin did not enter.
 */
export function ExperienceDetail({
  experience,
  locale,
  compact = false,
  headingId,
}: {
  experience: ExperienceView;
  locale: Locale;
  compact?: boolean;
  headingId?: string;
}) {
  const t = useTranslations("experience");
  const tc = useTranslations("common");
  const style = typeStyle(experience.type);
  const title = pickWithFallback(experience.title, locale);
  const summary = pick(experience.summary, locale);
  const description = pick(experience.description, locale);
  const role = pick(experience.role, locale);
  const organization = pick(experience.organization, locale);
  const contributions = pick(experience.contributions, locale)
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
  const dates = formatRange(experience.startDate, experience.endDate, experience.isCurrent, locale, tc("present"));
  const location = experience.location;
  const place = location ? [pick(location.name, locale), pick(location.city, locale), pick(location.country, locale)].filter(Boolean) : [];
  const images = experience.media.filter((m) => m.kind === "image" && m.url);
  const docs = [...experience.media.filter((m) => m.kind === "pdf" && m.url), ...experience.customMedia.filter((m) => m.kind === "pdf" && m.url)];
  const links = experience.externalLinks.filter((l) => l.url);
  const Heading = compact ? "h2" : "h1";

  return (
    <article className="space-y-8">
      <header className="space-y-4">
        {experience.type && (
          <p className={`inline-flex items-center gap-2 text-sm font-medium ${style.label}`} style={style.color ? { color: style.color } : undefined}>
            <DynamicIcon name={experience.type.icon} className="h-4 w-4" />
            {pickWithFallback(experience.type.name, locale)}
          </p>
        )}
        <Heading id={headingId} className={`font-display font-semibold leading-tight text-white ${compact ? "text-2xl" : "text-4xl sm:text-5xl"}`}>
          {title}
        </Heading>
        {summary && <p className={`leading-relaxed text-silver/80 ${compact ? "text-sm" : "max-w-3xl text-lg"}`}>{summary}</p>}
        {(role || organization || dates || place.length > 0) && (
          <dl className={`grid gap-3 text-sm ${compact ? "" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
            {role && (
              <div className="flex items-start gap-2">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden />
                <div>
                  <dt className="text-xs text-mist">{t("role")}</dt>
                  <dd className="text-silver">{role}</dd>
                </div>
              </div>
            )}
            {organization && (
              <div className="flex items-start gap-2">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden />
                <div>
                  <dt className="text-xs text-mist">{t("organization")}</dt>
                  <dd className="text-silver">{organization}</dd>
                </div>
              </div>
            )}
            {dates && (
              <div className="flex items-start gap-2">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden />
                <div>
                  <dt className="text-xs text-mist">{t("dates")}</dt>
                  <dd className="text-silver">{dates}</dd>
                </div>
              </div>
            )}
            {place.length > 0 && (
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden />
                <div>
                  <dt className="text-xs text-mist">{t("location")}</dt>
                  <dd className="text-silver">{place.join(locale === "ar" ? "، " : ", ")}</dd>
                </div>
              </div>
            )}
          </dl>
        )}
      </header>

      {experience.cover?.url && !compact && (
        <div className="relative aspect-[21/9] overflow-hidden rounded-3xl border border-line">
          <Image src={experience.cover.url} alt={pick(experience.cover.alt, locale)} fill priority sizes="(min-width: 1280px) 1200px, 100vw" className="object-cover" />
        </div>
      )}

      {description && (
        <section aria-labelledby={`${experience.id}-about`} className="space-y-3">
          <h2 id={`${experience.id}-about`} className="eyebrow">
            {t("about")}
          </h2>
          <div className={`whitespace-pre-line leading-relaxed text-silver/85 ${compact ? "text-sm" : "max-w-3xl text-base"}`}>{description}</div>
        </section>
      )}

      {contributions.length > 0 && (
        <section aria-labelledby={`${experience.id}-contrib`} className="space-y-3">
          <h2 id={`${experience.id}-contrib`} className="eyebrow">
            {t("contributions")}
          </h2>
          <ul className="space-y-2">
            {contributions.map((c, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed text-silver/85">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" aria-hidden />
                {c}
              </li>
            ))}
          </ul>
        </section>
      )}

      {experience.type && experience.type.fields.length > 0 && (
        <CustomFieldsWrapper title={t("details")} id={`${experience.id}-details`}>
          <CustomFieldsDisplay fields={experience.type.fields} data={experience.customData} media={experience.customMedia} locale={locale} />
        </CustomFieldsWrapper>
      )}

      {experience.skills.length > 0 && (
        <section aria-labelledby={`${experience.id}-skills`} className="space-y-3">
          <h2 id={`${experience.id}-skills`} className="eyebrow">
            {t("skills")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {experience.skills.map((s) => (
              <li key={s.id} className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white/[0.03] px-3 py-1 text-xs text-silver">
                <DynamicIcon name={s.icon} className="h-3.5 w-3.5 text-cyan" />
                {pickWithFallback(s.name, locale)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {images.length > 0 && (
        <section aria-labelledby={`${experience.id}-gallery`} className="space-y-3">
          <h2 id={`${experience.id}-gallery`} className="eyebrow">
            {t("gallery")}
          </h2>
          <ul className={`grid gap-3 ${compact ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
            {images.map((m) => (
              <li key={m.id} className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line">
                <Image src={m.url!} alt={pick(m.alt, locale)} fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {docs.length > 0 && (
        <section aria-labelledby={`${experience.id}-docs`} className="space-y-3">
          <h2 id={`${experience.id}-docs`} className="eyebrow">
            {t("documents")}
          </h2>
          <ul className="grid gap-2">
            {docs.map((m) => (
              <li key={m.id}>
                <a href={m.url!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-cyan hover:underline">
                  <FileText className="h-4 w-4" aria-hidden />
                  {pick(m.title, locale) || t("openDocument")}
                  <span className="sr-only">({tc("openExternal")})</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(links.length > 0 || experience.related.length > 0) && (
        <section className="grid gap-6 sm:grid-cols-2">
          {links.length > 0 && (
            <div className="space-y-3">
              <h2 className="eyebrow">{t("links")}</h2>
              <ul className="space-y-2">
                {links.map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-cyan hover:underline">
                      {pick(l.label, locale) || l.url.replace(/^https?:\/\//, "")}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">({tc("openExternal")})</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {experience.related.length > 0 && (
            <div className="space-y-3">
              <h2 className="eyebrow">{t("related")}</h2>
              <ul className="space-y-2">
                {experience.related.map((r) => (
                  <li key={r.id}>
                    <Link href={`/experiences/${r.slug}`} className="text-sm text-silver hover:text-white hover:underline">
                      {pickWithFallback(r.title, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </article>
  );
}

function CustomFieldsWrapper({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  // CustomFieldsDisplay returns null when nothing is filled; CSS hides the empty section.
  return (
    <section aria-labelledby={id} className="space-y-3 has-[dl]:block [&:not(:has(dl))]:hidden">
      <h2 id={id} className="eyebrow">
        {title}
      </h2>
      {children}
    </section>
  );
}
