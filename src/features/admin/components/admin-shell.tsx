"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Award, ExternalLink, Image as ImageIcon, Languages, LayoutDashboard, Layers, LogOut, MapPin, Menu, Route, Settings, Shapes, Tags, X } from "lucide-react";
import { logout, setAdminLocale } from "@/features/admin/actions/auth";
import { cn } from "@/lib/cn";
import { FeedbackProvider } from "./feedback";

const NAV = [
  { href: "/admin", key: "overview", icon: LayoutDashboard },
  { href: "/admin/experiences", key: "experiences", icon: Layers },
  { href: "/admin/experience-types", key: "types", icon: Shapes },
  { href: "/admin/locations", key: "locations", icon: MapPin },
  { href: "/admin/skills", key: "skills", icon: Tags },
  { href: "/admin/achievements", key: "achievements", icon: Award },
  { href: "/admin/journey", key: "journey", icon: Route },
  { href: "/admin/media", key: "media", icon: ImageIcon },
  { href: "/admin/settings", key: "settings", icon: Settings },
] as const;

export function AdminShell({ children, banner }: { children: ReactNode; banner?: { tone: "warning" | "danger"; text: string } }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav aria-label={t("nav.menu")} className="flex-1 space-y-0.5 px-3">
      {NAV.map(({ href, key, icon: Icon }) => (
        <NextLink
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          aria-current={isActive(href) ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
            isActive(href) ? "bg-violet/15 text-white" : "text-silver/70 hover:bg-white/5 hover:text-white",
          )}
        >
          <Icon className={cn("h-4 w-4", isActive(href) ? "text-violet-soft" : "")} aria-hidden />
          {t(`nav.${key}`)}
        </NextLink>
      ))}
    </nav>
  );

  const footer = (
    <div className="space-y-1 border-t border-line p-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await setAdminLocale(locale === "en" ? "ar" : "en");
            router.refresh();
          })
        }
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-silver/70 hover:bg-white/5 hover:text-white"
        aria-label={t("nav.language")}
      >
        <Languages className="h-4 w-4" aria-hidden />
        {locale === "en" ? "العربية" : "English"}
      </button>
      <a href={`/${locale}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-silver/70 hover:bg-white/5 hover:text-white">
        <ExternalLink className="h-4 w-4" aria-hidden />
        {t("nav.viewSite")}
      </a>
      <form action={logout}>
        <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-silver/70 hover:bg-white/5 hover:text-white">
          <LogOut className="h-4 w-4" aria-hidden />
          {t("nav.logout")}
        </button>
      </form>
    </div>
  );

  return (
    <FeedbackProvider>
      <div className="min-h-dvh bg-midnight lg:grid lg:grid-cols-[248px_1fr]">
        <aside className="sticky top-0 hidden h-dvh flex-col border-e border-line bg-abyss lg:flex">
          <div className="px-6 py-5 text-sm font-semibold tracking-[0.2em] text-white">{t("brand")}</div>
          {nav}
          {footer}
        </aside>

        <div className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-abyss/95 px-4 py-3 backdrop-blur lg:hidden">
          <span className="text-sm font-semibold tracking-[0.2em] text-white">{t("brand")}</span>
          <button type="button" aria-expanded={open} aria-controls="admin-mobile-nav" onClick={() => setOpen((v) => !v)} aria-label={t("nav.menu")} className="rounded-lg border border-line-strong p-2">
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        {open && (
          <div id="admin-mobile-nav" className="fixed inset-x-0 top-[57px] z-40 flex max-h-[calc(100dvh-57px)] flex-col overflow-y-auto border-b border-line bg-abyss py-3 lg:hidden">
            {nav}
            {footer}
          </div>
        )}

        <div className="min-w-0">
          {banner && (
            <div className={cn("border-b px-4 py-2 text-xs sm:px-8", banner.tone === "warning" ? "border-warning/30 bg-warning/10 text-warning" : "border-danger/30 bg-danger/10 text-danger")}>
              {banner.text}
            </div>
          )}
          <main id="admin-main" className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
            {children}
          </main>
        </div>
      </div>
    </FeedbackProvider>
  );
}
