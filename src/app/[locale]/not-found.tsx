import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  const t = useTranslations("common");
  return (
    <div className="bg-starfield grid min-h-[80dvh] place-items-center px-4 pt-[var(--header-h)] text-center">
      <div className="space-y-4">
        <p className="eyebrow">404</p>
        <h1 className="font-display text-3xl font-semibold text-white">{t("notFoundTitle")}</h1>
        <p className="text-mist">{t("notFoundBody")}</p>
        <Link href="/" className={buttonClasses("secondary", "md")}>
          {t("goHome")}
        </Link>
      </div>
    </div>
  );
}
