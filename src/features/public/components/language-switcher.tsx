"use client";

import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/** Switches language while keeping the current page (slugs are shared between languages). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const other: Locale = locale === "en" ? "ar" : "en";
  return (
    <Link
      href={pathname}
      locale={other}
      hrefLang={other}
      lang={other}
      aria-label={t("switchLanguageLabel")}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs font-medium text-silver/90 transition hover:border-cyan/60 hover:text-white",
        className,
      )}
    >
      <Languages className="h-3.5 w-3.5" aria-hidden />
      <span className={other === "ar" ? "font-arabic text-[13px]" : ""}>{t("switchLanguage")}</span>
    </Link>
  );
}
