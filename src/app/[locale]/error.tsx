"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function PublicError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("common");
  return (
    <div className="grid min-h-[70dvh] place-items-center px-4 pt-[var(--header-h)] text-center">
      <div className="space-y-4">
        <h1 className="font-display text-2xl text-white">{t("error")}</h1>
        <Button variant="secondary" onClick={reset}>
          {t("retry")}
        </Button>
      </div>
    </div>
  );
}
