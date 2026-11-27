"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { setExperienceTypeActive } from "@/features/admin/actions/types";
import { Button } from "@/components/ui/button";
import { useFeedback } from "./feedback";

export function TypeActiveToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const t = useTranslations("admin.common");
  const router = useRouter();
  const feedback = useFeedback();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setExperienceTypeActive(id, !isActive);
          if (!r.ok) return feedback.error(r.error);
          router.refresh();
        })
      }
    >
      {isActive ? t("deactivate") : t("activate")}
    </Button>
  );
}
