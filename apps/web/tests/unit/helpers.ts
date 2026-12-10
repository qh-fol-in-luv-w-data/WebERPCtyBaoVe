import type { Ctx } from "@/lib/data/types";
import { getDb, getNow } from "@/lib/mock/store";

export function ctxFor(userId: string): Ctx {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error(`Không có user ${userId}`);
  return { db, user, scope: user.scope, now: getNow() };
}
