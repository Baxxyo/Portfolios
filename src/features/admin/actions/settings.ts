"use server";

import { settingsInputSchema } from "@/lib/validation/entities";
import { revalidatePublicContent } from "@/lib/revalidate";
import { adminAction, parseOrThrow } from "./result";

export async function saveSettings(values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(settingsInputSchema, values);
    await repo.updateSettings(input);
    await repo.addAudit({ entity: "settings", entityId: null, action: "update", summary: "site settings" });
    revalidatePublicContent();
    return undefined;
  });
}
