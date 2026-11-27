"use server";

import { experienceTypeInputSchema } from "@/lib/validation/entities";
import { revalidatePublicContent } from "@/lib/revalidate";
import { adminAction, idSchema, parseOrThrow } from "./result";

export async function saveExperienceType(id: string | null, values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(experienceTypeInputSchema, values);
    input.fields = input.fields.map((f, i) => ({ ...f, sortOrder: i }));
    const saved = id ? await repo.updateType(parseOrThrow(idSchema, id), input) : await repo.createType(input);
    await repo.addAudit({ entity: "experience_type", entityId: saved.id, action: id ? "update" : "create", summary: saved.slug, snapshot: saved });
    revalidatePublicContent();
    return { id: saved.id };
  });
}

export async function setExperienceTypeActive(id: string, isActive: boolean) {
  return adminAction(async ({ repo }) => {
    const type = await repo.getType(parseOrThrow(idSchema, id));
    if (!type) return undefined;
    await repo.updateType(type.id, { ...type, isActive, fields: type.fields.map((f) => ({ ...f, help: f.help })) });
    await repo.addAudit({ entity: "experience_type", entityId: type.id, action: isActive ? "activate" : "deactivate", summary: type.slug });
    revalidatePublicContent();
    return undefined;
  });
}

export async function deleteExperienceType(id: string) {
  return adminAction(async ({ repo }) => {
    await repo.deleteType(parseOrThrow(idSchema, id));
    await repo.addAudit({ entity: "experience_type", entityId: id, action: "delete", summary: "" });
    revalidatePublicContent();
    return undefined;
  });
}
