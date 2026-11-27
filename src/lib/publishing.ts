import type { Achievement, Experience, ExperienceType, Location, PublishStatus } from "@/lib/domain/types";
import { isFilled } from "@/lib/domain/types";
import { validateCustomData } from "@/lib/custom-fields/values";

export type WorkflowAction = "submit" | "publish" | "unpublish" | "archive" | "restore";

/** Allowed status transitions. Saving content never changes status; only these explicit actions do. */
const TRANSITIONS: Record<WorkflowAction, { from: PublishStatus[]; to: PublishStatus }> = {
  submit: { from: ["draft"], to: "review" },
  publish: { from: ["draft", "review"], to: "published" },
  unpublish: { from: ["published", "review"], to: "draft" },
  archive: { from: ["draft", "review", "published"], to: "archived" },
  restore: { from: ["archived"], to: "draft" },
};

export function nextStatus(current: PublishStatus, action: WorkflowAction): PublishStatus | null {
  const rule = TRANSITIONS[action];
  return rule.from.includes(current) ? rule.to : null;
}

export function availableActions(current: PublishStatus): WorkflowAction[] {
  return (Object.keys(TRANSITIONS) as WorkflowAction[]).filter((a) => TRANSITIONS[a].from.includes(current));
}

/** A readiness problem is an i18n key under `publishing.problems.*` plus an optional field path. */
export type ReadinessProblem = { code: string; field?: string };

export function experienceReadiness(
  experience: Pick<
    Experience,
    "title" | "summary" | "description" | "slug" | "showOnMap" | "locationId" | "customData" | "startDate"
  >,
  type: ExperienceType | null,
  location: Location | null,
): ReadinessProblem[] {
  const problems: ReadinessProblem[] = [];
  if (!experience.slug) problems.push({ code: "slug", field: "slug" });
  if (!isFilled(experience.title)) problems.push({ code: "title", field: "title" });
  if (!isFilled(experience.summary)) problems.push({ code: "summary", field: "summary" });
  if (!isFilled(experience.description)) problems.push({ code: "description", field: "description" });
  if (!type) problems.push({ code: "type", field: "typeId" });
  else if (!type.isActive) problems.push({ code: "typeInactive", field: "typeId" });
  if (experience.showOnMap) {
    if (!location) problems.push({ code: "locationRequired", field: "locationId" });
    else if (location.latitude == null || location.longitude == null) {
      problems.push({ code: "locationCoordinates", field: "locationId" });
    } else if (!isFilled(location.name)) {
      problems.push({ code: "locationName", field: "locationId" });
    }
  }
  if (type) {
    const result = validateCustomData(type.fields, experience.customData, "publish");
    if (!result.ok) {
      for (const field of Object.keys(result.errors)) problems.push({ code: "customField", field: `customData.${field}` });
    }
  }
  return problems;
}

export function achievementReadiness(a: Pick<Achievement, "title" | "slug" | "description" | "issuer">): ReadinessProblem[] {
  const problems: ReadinessProblem[] = [];
  if (!a.slug) problems.push({ code: "slug", field: "slug" });
  if (!isFilled(a.title)) problems.push({ code: "title", field: "title" });
  if (!isFilled(a.description)) problems.push({ code: "description", field: "description" });
  if (!isFilled(a.issuer)) problems.push({ code: "issuer", field: "issuer" });
  return problems;
}
