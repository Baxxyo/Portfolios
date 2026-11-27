"use server";

import { journeyStopInputSchema, reorderSchema } from "@/lib/validation/entities";
import { revalidatePublicContent } from "@/lib/revalidate";
import { adminAction, idSchema, parseOrThrow } from "./result";

export async function saveJourneyStop(id: string | null, values: unknown) {
  return adminAction(async ({ repo }) => {
    const input = parseOrThrow(journeyStopInputSchema, values);
    const saved = id ? await repo.updateJourneyStop(parseOrThrow(idSchema, id), input) : await repo.createJourneyStop(input);
    await repo.addAudit({ entity: "journey_stop", entityId: saved.id, action: id ? "update" : "create", summary: saved.title.en });
    revalidatePublicContent();
    return { id: saved.id };
  });
}

export async function setJourneyStopActive(id: string, isActive: boolean) {
  return adminAction(async ({ repo }) => {
    const stop = await repo.getJourneyStop(parseOrThrow(idSchema, id));
    if (!stop) return undefined;
    await repo.updateJourneyStop(stop.id, { ...stop, isActive });
    revalidatePublicContent();
    return undefined;
  });
}

export async function reorderJourneyStops(orderedIds: unknown) {
  return adminAction(async ({ repo }) => {
    const ids = parseOrThrow(reorderSchema, orderedIds);
    await repo.reorderJourneyStops(ids);
    await repo.addAudit({ entity: "journey_stop", entityId: null, action: "reorder", summary: `${ids.length} stops` });
    revalidatePublicContent();
    return undefined;
  });
}

export async function deleteJourneyStop(id: string) {
  return adminAction(async ({ repo }) => {
    await repo.deleteJourneyStop(parseOrThrow(idSchema, id));
    await repo.addAudit({ entity: "journey_stop", entityId: id, action: "delete", summary: "" });
    revalidatePublicContent();
    return undefined;
  });
}
