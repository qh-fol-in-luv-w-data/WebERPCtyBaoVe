import "server-only";
import { getCtx } from "./context";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { PayrollLockedError } from "./payroll-guard";
import type { Ctx } from "./types";

export async function withCtx<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const ctx = await getCtx();
  try {
    return fn(ctx);
  } catch (e) {
    if (e instanceof ForbiddenError || e instanceof NotFoundError || e instanceof PayrollLockedError) return { ok: false, error: e.message };
    throw e;
  }
}
