"use server";

import { experienceInputSchema } from "@/lib/validation/entities";
import { validateCustomData } from "@/lib/custom-fields/values";
import { experienceReadiness, nextStatus, type WorkflowAction } from "@/lib/publishing";
import { RepositoryError } from "@/lib/data/repository";
import { revalidatePublicContent } from "@/lib/revalidate";
import { adminAction, ActionValidationError, idSchema, parseOrThrow } from "./result";
import type { Repository } from "@/lib/data/repository";
import type { Experience } from "@/lib/domain/types";

async function readiness(repo: Repository, e: Pick<Experience, "title" | "summary" | "description" | "slug" | "showOnMap" | "locationId" | "customData" | "startDate" | "typeId">) {
  const [type, location] = await Promise.all([repo.getType(e.typeId), e.locationId ? repo.getLocation(e.locationId) : null]);
  return experienceReadiness(e, type, location);
}

/** Saves content only. Never changes publication status (a new experience is always a draft). */
export async function saveExperience(id: string | null, values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(experienceInputSchema, values);
    const type = await repo.getType(input.typeId);
    if (!type) throw new ActionValidationError({ typeId: "required" });
    const custom = validateCustomData(type.fields, input.customData, "draft");
    if (!custom.ok) {
      throw new ActionValidationError(Object.fromEntries(Object.entries(custom.errors).map(([k, v]) => [`customData.${k}`, v])));
    }
    input.customData = custom.data;

    let saved: Experience;
    if (id) {
      const existing = await repo.getExperience(parseOrThrow(idSchema, id));
      if (!existing) throw new RepositoryError("notFound");
      if (existing.status === "published") {
        // Editing live content: it must stay publishable, otherwise the admin has to unpublish first.
        const problems = await readiness(repo, { ...existing, ...input, customData: custom.data });
        if (problems.length) throw new ActionValidationError({}, problems, "notPublishable");
      }
      saved = await repo.updateExperience(existing.id, input);
    } else {
      saved = await repo.createExperience(input);
    }
    await repo.addAudit({ entity: "experience", entityId: saved.id, action: id ? "update" : "create", summary: saved.title.en || saved.title.ar, snapshot: saved });
    if (saved.status === "published") revalidatePublicContent();
    return { id: saved.id, status: saved.status, updatedAt: saved.updatedAt };
  });
}

export async function experienceWorkflow(id: string, action: WorkflowAction) {
  return adminAction(async ({ repo }) => {
    const existing = await repo.getExperience(parseOrThrow(idSchema, id));
    if (!existing) throw new RepositoryError("notFound");
    const target = nextStatus(existing.status, action);
    if (!target) throw new ActionValidationError({}, [{ code: "transition" }], "transition");
    if (target === "published" || target === "review") {
      const problems = await readiness(repo, existing);
      if (problems.length) throw new ActionValidationError({}, problems, "notPublishable");
    }
    const saved = await repo.setExperienceStatus(existing.id, target);
    await repo.addAudit({ entity: "experience", entityId: saved.id, action, summary: `${existing.status} → ${target}` });
    revalidatePublicContent();
    return { status: saved.status };
  });
}

export async function checkExperienceReadiness(id: string) {
  return adminAction(async ({ repo }) => {
    const existing = await repo.getExperience(parseOrThrow(idSchema, id));
    if (!existing) throw new RepositoryError("notFound");
    return readiness(repo, existing);
  });
}

export async function duplicateExperience(id: string) {
  return adminAction(async ({ repo }) => {
    const source = await repo.getExperience(parseOrThrow(idSchema, id));
    if (!source) throw new RepositoryError("notFound");
    const all = await repo.listExperiences("admin");
    const taken = new Set(all.map((e) => e.slug));
    let n = 1;
    let slug = `${source.slug}-copy`.slice(0, 115);
    while (taken.has(slug)) slug = `${source.slug}-copy-${++n}`.slice(0, 120);
    const input = parseOrThrow(experienceInputSchema, {
      ...source,
      slug,
      title: { en: source.title.en ? `${source.title.en} (copy)` : "", ar: source.title.ar ? `${source.title.ar} (نسخة)` : "" },
    });
    const copy = await repo.createExperience(input, { isSample: source.isSample });
    await repo.addAudit({ entity: "experience", entityId: copy.id, action: "duplicate", summary: `from ${source.slug}` });
    return { id: copy.id };
  });
}

export async function deleteExperience(id: string) {
  return adminAction(async ({ repo }) => {
    const existing = await repo.getExperience(parseOrThrow(idSchema, id));
    if (!existing) throw new RepositoryError("notFound");
    await repo.deleteExperience(existing.id);
    await repo.addAudit({ entity: "experience", entityId: existing.id, action: "delete", summary: existing.slug, snapshot: existing });
    revalidatePublicContent();
    return undefined;
  });
}
