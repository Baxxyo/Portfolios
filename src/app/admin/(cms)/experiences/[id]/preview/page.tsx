import NextLink from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { adminContext, withMediaUrls } from "@/features/admin/data";
import { buildExperienceViews } from "@/lib/data/views";
import { isLocale, dirFor, type Locale } from "@/i18n/routing";
import { ExperiencePreview } from "@/features/admin/components/experience-preview";
import { StatusBadge } from "@/features/admin/components/status-badge";

export const metadata = { title: "Preview", robots: { index: false } };

/** Admin-only preview of any status, rendered with the public component in the chosen language. */
export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ locale?: string }> }) {
  const { id } = await params;
  const { locale: requested } = await searchParams;
  const locale: Locale = isLocale(requested) ? requested : "en";
  const { repo, storage } = await adminContext();
  const experience = await repo.getExperience(id);
  if (!experience) notFound();
  const [types, locations, skills, media, experiences] = await Promise.all([
    repo.listTypes("admin"),
    repo.listLocations("admin"),
    repo.listSkills("admin"),
    repo.listMedia("admin"),
    repo.listExperiences("admin"),
  ]);
  // Mirror the public site: only public files are shown (private media never appears publicly).
  const publicMedia = await withMediaUrls(media.filter((m) => m.isPublic), storage);
  const [view] = buildExperienceViews({ types, locations, skills, media: publicMedia, experiences }, [experience]);
  const t = await getTranslations({ locale, namespace: "experience" });
  const ta = await getTranslations("admin.preview");
  const messages = (await import(`@/messages/${locale}.json`)).default;
  return (
    <div className="bg-starfield min-h-dvh">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-warning backdrop-blur sm:px-8">
        <span className="flex items-center gap-2">
          <StatusBadge status={experience.status} /> {t("previewBanner")}
        </span>
        <span className="flex gap-3">
          <span>{ta("language")}:</span>
          <NextLink href={`?locale=en`} className={locale === "en" ? "underline" : ""}>
            EN
          </NextLink>
          <NextLink href={`?locale=ar`} className={locale === "ar" ? "underline" : ""}>
            AR
          </NextLink>
          <NextLink href={`/admin/experiences/${id}`} className="underline">
            {ta("back")}
          </NextLink>
        </span>
      </div>
      <div lang={locale} dir={dirFor(locale)} className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ExperiencePreview experience={view} locale={locale} />
        </NextIntlClientProvider>
      </div>
    </div>
  );
}
