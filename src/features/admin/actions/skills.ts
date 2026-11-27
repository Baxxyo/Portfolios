"use server";

import { skillInputSchema } from "@/lib/validation/entities";
import { revalidatePublicContent } from "@/lib/revalidate";
import { adminAction, idSchema, parseOrThrow } from "./result";

export async function saveSkill(id: string | null, values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(skillInputSchema, values);
    const saved = id ? await repo.updateSkill(parseOrThrow(idSchema, id), input) : await repo.createSkill(input);
    await repo.addAudit({ entity: "skill", entityId: saved.id, action: id ? "update" : "create", summary: saved.slug });
    revalidatePublicContent();
    return { id: saved.id };
  });
}

export async function deleteSkill(id: string) {
  return adminAction(async ({ repo }) => {
    await repo.deleteSkill(parseOrThrow(idSchema, id));
    await repo.addAudit({ entity: "skill", entityId: id, action: "delete", summary: "" });
    revalidatePublicContent();
    return undefined;
  });
}
