import "server-only";
import { flushOutboxEmails } from "@/lib/server/mailer";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";
import { getCtx } from "./context";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { PayrollLockedError } from "./payroll-guard";
import type { Ctx } from "./types";

export async function withCtx<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  await ensureDbReady();
  const ctx = await getCtx();
  try {
    const res = fn(ctx);
    if (res.ok) {
      await persistDb(ctx.db);
      void flushOutboxEmails(ctx.db).catch(() => undefined);
    }
    return res;
  } catch (e) {
    if (e instanceof ForbiddenError || e instanceof NotFoundError || e instanceof PayrollLockedError) return { ok: false, error: e.message };
    throw e;
  }
}
