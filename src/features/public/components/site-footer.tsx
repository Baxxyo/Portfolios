import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { SiteSettings } from "@/lib/domain/types";
import { pickWithFallback } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";

export async function SiteFooter({ settings, locale }: { settings: SiteSettings; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "nav" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const name = pickWithFallback(settings.ownerName, locale) || "BADRYAH";
  return (
    <footer className="relative border-t border-line bg-midnight">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto]">
        <div>
          <p className="font-display text-sm font-semibold tracking-[0.3em] text-white">{name}</p>
          <p className="mt-2 max-w-sm text-sm text-mist">{pickWithFallback(settings.tagline, locale)}</p>
        </div>
        <nav aria-label={t("primary")}>
          <ul className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm text-silver/75 sm:grid-cols-4">
            {(["journey", "experiences", "projects", "achievements", "skills", "about", "contact"] as const).map((k) => (
              <li key={k}>
                <Link href={`/${k}`} className="hover:text-white">
                  {t(k)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-mist/80 sm:px-6">
          © {new Date().getFullYear()} {name}. {tc("allRights")}
        </p>
      </div>
    </footer>
  );
}
