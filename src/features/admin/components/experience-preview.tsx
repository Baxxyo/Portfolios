"use client";

import type { ExperienceView } from "@/lib/domain/types";
import type { Locale } from "@/i18n/routing";
import { ExperienceDetail } from "@/features/experiences/components/experience-detail";

/** Client wrapper so the public detail component renders with the preview language's messages. */
export function ExperiencePreview({ experience, locale }: { experience: ExperienceView; locale: Locale }) {
  return <ExperienceDetail experience={experience} locale={locale} />;
}
