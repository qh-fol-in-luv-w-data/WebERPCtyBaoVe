import "server-only";
import type { Permission } from "@/lib/domain/permissions";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";
import { getViewScope, requireUser } from "./session";
import type { Ctx } from "./types";

export async function getCtx(perm?: Permission): Promise<Ctx> {
  const db = await ensureDbReady();
  const user = await requireUser(perm);
  return { db, user, scope: await getViewScope(user), now: getNow() };
}
