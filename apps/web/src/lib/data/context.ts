import "server-only";
import type { Permission } from "@/lib/domain/permissions";
import { getDb, getNow } from "@/lib/mock/store";
import { getViewScope, requireUser } from "./session";
import type { Ctx } from "./types";

export async function getCtx(perm?: Permission): Promise<Ctx> {
  const user = await requireUser(perm);
  return { db: getDb(), user, scope: await getViewScope(user), now: getNow() };
}
