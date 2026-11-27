import "server-only";
import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { RepositoryError } from "@/lib/data/repository";
import { requireAdmin, type AdminSession } from "@/lib/auth/admin";
import { getAdminRepository } from "@/lib/data";
import type { MediaStorage, Repository } from "@/lib/data/repository";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/common";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors; problems?: { code: string; field?: string }[] };

export class ActionValidationError extends Error {
  constructor(public fieldErrors: FieldErrors, public problems?: { code: string; field?: string }[], public errorKey = "validation") {
    super("validation");
  }
}

type Ctx = { session: AdminSession; repo: Repository; storage: MediaStorage };

/**
 * Wraps every CMS mutation: authorizes the admin on the server (never trusting the client), maps expected
 * failures to i18n error keys, and logs unexpected ones without leaking internals to the browser.
 */
export async function adminAction<T>(fn: (ctx: Ctx) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const session = await requireAdmin();
    const { repo, storage } = await getAdminRepository();
    return { ok: true, data: await fn({ session, repo, storage }) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ActionValidationError) {
      return { ok: false, error: error.errorKey, fieldErrors: error.fieldErrors, problems: error.problems };
    }
    if (error instanceof z.ZodError) return { ok: false, error: "validation", fieldErrors: toFieldErrors(error) };
    if (error instanceof RepositoryError) {
      if (error.code === "unavailable") console.error("[admin action]", error.message);
      return { ok: false, error: error.code };
    }
    console.error("[admin action] unexpected error", error);
    return { ok: false, error: "unexpected" };
  }
}

export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ActionValidationError(toFieldErrors(result.error));
  return result.data;
}

export const idSchema = z.string().uuid();
