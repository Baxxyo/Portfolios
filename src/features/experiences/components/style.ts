import type { ExperienceType, VisualStyle } from "@/lib/domain/types";

/** Specialized visual treatments for common styles; any new type uses "generic" or its configured color. */
const STYLES: Record<VisualStyle, { ring: string; glow: string; label: string }> = {
  generic: { ring: "from-silver/40 to-silver/5", glow: "rgb(217 224 241 / 0.25)", label: "text-silver" },
  project: { ring: "from-violet/70 to-cyan/30", glow: "rgb(118 87 232 / 0.4)", label: "text-violet-soft" },
  event: { ring: "from-cyan/70 to-violet/30", glow: "rgb(41 217 232 / 0.35)", label: "text-cyan" },
  leadership: { ring: "from-violet/70 to-silver/20", glow: "rgb(154 132 240 / 0.35)", label: "text-violet-soft" },
  learning: { ring: "from-silver/60 to-cyan/20", glow: "rgb(217 224 241 / 0.3)", label: "text-silver" },
  research: { ring: "from-cyan/60 to-silver/20", glow: "rgb(41 217 232 / 0.3)", label: "text-cyan" },
  volunteering: { ring: "from-cyan/50 to-violet/40", glow: "rgb(41 217 232 / 0.3)", label: "text-cyan" },
};

export function typeStyle(type: Pick<ExperienceType, "visualStyle" | "color"> | null | undefined) {
  const base = STYLES[type?.visualStyle ?? "generic"] ?? STYLES.generic;
  return { ...base, color: type?.color ?? null };
}
