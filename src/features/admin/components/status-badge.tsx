import { useTranslations } from "next-intl";
import type { PublishStatus } from "@/lib/domain/types";
import { Badge } from "@/components/ui/badge";

const TONE: Record<PublishStatus, "neutral" | "warning" | "success" | "danger"> = {
  draft: "neutral",
  review: "warning",
  published: "success",
  archived: "danger",
};

export function StatusBadge({ status }: { status: PublishStatus }) {
  const t = useTranslations("publishing.status");
  return <Badge tone={TONE[status]}>{t(status)}</Badge>;
}
