import { toIsoVn } from "@/lib/domain/time";
import type { AppUser, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";

/** Người dùng của phiên: tài khoản khóa coi như chưa đăng nhập (H-3), có hiệu lực từ request kế tiếp */
export function userForSession(db: Pick<Db, "users">, id: ID | undefined): AppUser | null {
  const u = id ? db.users.find((x) => x.id === id) : undefined;
  return u && u.status === "active" ? u : null;
}

/** Đăng nhập demo (H-4): chặn tài khoản khóa, ghi giờ đăng nhập và audit `auth.login` */
export function signIn(db: Db, userId: ID, now: Date): { ok: true; user: AppUser } | { ok: false; error: "missing" | "locked" } {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: "missing" };
  if (user.status === "locked") return { ok: false, error: "locked" };
  user.lastLoginAt = toIsoVn(now);
  recordAudit(db, { userId: user.id, action: "auth.login", entityType: "user", entityId: user.id, summary: "Đăng nhập", before: null, after: null });
  return { ok: true, user };
}
