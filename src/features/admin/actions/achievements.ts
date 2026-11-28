"use server";

import { achievementInputSchema } from "@/lib/validation/entities";
import { achievementReadiness, nextStatus, type WorkflowAction } from "@/lib/publishing";
import { RepositoryError } from "@/lib/data/repository";
import { revalidatePublicContent } from "@/lib/revalidate";
import { adminAction, ActionValidationError, idSchema, parseOrThrow } from "./result";

export async function saveAchievement(id: string | null, values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(achievementInputSchema, values);
    if (id) {
      const existing = await repo.getAchievement(parseOrThrow(idSchema, id));
      if (!existing) throw new RepositoryError("notFound");
      if (existing.status === "published") {
        const problems = achievementReadiness({ ...existing, ...input });
        if (problems.length) throw new ActionValidationError({}, problems, "notPublishable");
      }
    }
    const saved = id ? await repo.updateAchievement(id, input) : await repo.createAchievement(input);
    await repo.addAudit({ entity: "achievement", entityId: saved.id, action: id ? "update" : "create", summary: saved.slug, snapshot: saved });
    if (saved.status === "published") revalidatePublicContent();
    return { id: saved.id, slug: saved.slug, title: saved.title, status: saved.status };
  });
}

export async function achievementWorkflow(id: string, action: WorkflowAction) {
  return adminAction(async ({ repo }) => {
    const existing = await repo.getAchievement(parseOrThrow(idSchema, id));
    if (!existing) throw new RepositoryError("notFound");
    const target = nextStatus(existing.status, action);
    if (!target) throw new ActionValidationError({}, [{ code: "transition" }], "transition");
    if (target === "published" || target === "review") {
      const problems = achievementReadiness(existing);
      if (problems.length) throw new ActionValidationError({}, problems, "notPublishable");
    }
    await repo.setAchievementStatus(existing.id, target);
    await repo.addAudit({ entity: "achievement", entityId: existing.id, action, summary: `${existing.status} → ${target}` });
    revalidatePublicContent();
    return { status: target };
  });
}

export async function deleteAchievement(id: string) {
  return adminAction(async ({ repo }) => {
    await repo.deleteAchievement(parseOrThrow(idSchema, id));
    await repo.addAudit({ entity: "achievement", entityId: id, action: "delete", summary: "" });
    revalidatePublicContent();
    return undefined;
  });
}
