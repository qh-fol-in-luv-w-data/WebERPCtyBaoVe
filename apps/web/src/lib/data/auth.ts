import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { toIsoVn } from "@/lib/domain/time";
import type { AppUser, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const DEFAULT_NEW_USER_PASSWORD = "Baove@2026";

const SEEDED_PASSWORDS: Record<string, string> = {
  admin: "Admin@2026",
  "quanly.hn": "Quanly@2026",
  nhansu: "Nhansu@2026",
  ketoan: "Ketoan@2026",
  "chihuy.s01": "Chihuy@2026",
  "baove.s01": "Baove@2026",
  "baove.s04": "Baove@2026",
};

const hashCache = new Map<string, Buffer>();

function scryptDigest(secret: string, saltKey: string): Buffer {
  const cacheKey = `${saltKey}\0${secret}`;
  const cached = hashCache.get(cacheKey);
  if (cached) return cached;
  const buf = scryptSync(secret, `weberp-bv:${saltKey}`, 32);
  hashCache.set(cacheKey, buf);
  return buf;
}

export function hashUserPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(db: Pick<Db, "userPasswords">, user: Pick<AppUser, "id" | "username">, inputPassword: string): boolean {
  const stored = db.userPasswords[user.id];
  if (stored) {
    const [salt, hex] = stored.split(":");
    if (!salt || !hex) return false;
    const expectedBuf = Buffer.from(hex, "hex");
    const actualBuf = scryptSync(inputPassword, salt, 32);
    return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
  }
  const key = user.username.toLowerCase();
  const expected = SEEDED_PASSWORDS[key] ?? DEFAULT_NEW_USER_PASSWORD;
  const actualBuf = scryptDigest(inputPassword, key);
  const expectedBuf = scryptDigest(expected, key);
  return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
}

/** Người dùng của phiên: tài khoản khóa coi như chưa đăng nhập (H-3), có hiệu lực từ request kế tiếp */
export function userForSession(db: Pick<Db, "users">, id: ID | undefined): AppUser | null {
  const u = id ? db.users.find((x) => x.id === id) : undefined;
  return u && u.status === "active" ? u : null;
}

/** Đăng nhập theo mã người dùng (giữ cho test và nội bộ): chặn tài khoản khóa, ghi giờ đăng nhập và audit `auth.login` */
export function signIn(db: Db, userId: ID, now: Date): { ok: true; user: AppUser } | { ok: false; error: "missing" | "locked" } {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: "missing" };
  if (user.status === "locked") return { ok: false, error: "locked" };
  user.lastLoginAt = toIsoVn(now);
  recordAudit(db, { userId: user.id, action: "auth.login", entityType: "user", entityId: user.id, summary: "Đăng nhập", before: null, after: null });
  return { ok: true, user };
}

/** Đăng nhập bằng tên đăng nhập và mật khẩu (băm scrypt + so khớp timingSafeEqual phía server) */
export function signInWithCredentials(
  db: Db,
  username: string,
  password: string,
  now: Date,
  checkUser?: (u: AppUser) => boolean,
): { ok: true; user: AppUser } | { ok: false; error: "empty" | "invalid" | "locked" | "forbidden" } {
  const trimmed = username.trim();
  if (!trimmed || !password) return { ok: false, error: "empty" };
  const user = db.users.find((u) => u.username.toLowerCase() === trimmed.toLowerCase());
  if (!user || !verifyPassword(db, user, password)) return { ok: false, error: "invalid" };
  if (user.status === "locked") return { ok: false, error: "locked" };
  if (checkUser && !checkUser(user)) return { ok: false, error: "forbidden" };
  const res = signIn(db, user.id, now);
  if (!res.ok) return { ok: false, error: res.error === "locked" ? "locked" : "invalid" };
  return res;
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại"),
    newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự").max(100, "Mật khẩu tối đa 100 ký tự"),
    confirmPassword: z.string().min(1, "Nhập lại mật khẩu mới"),
  })
  .superRefine((v, ctx) => {
    if (v.newPassword && v.currentPassword && v.newPassword === v.currentPassword) {
      ctx.addIssue({ code: "custom", path: ["newPassword"], message: "Mật khẩu mới phải khác mật khẩu hiện tại" });
    }
    if (v.newPassword !== v.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Mật khẩu nhập lại chưa khớp" });
    }
  });

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự").max(100, "Mật khẩu tối đa 100 ký tự"),
});

/** Đổi mật khẩu tài khoản đang đăng nhập (lưu băm scrypt có muối, không ghi mật khẩu vào audit) */
export function changeOwnPassword(ctx: Ctx, raw: unknown): ActionResult {
  const parsed = changePasswordSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (!verifyPassword(ctx.db, ctx.user, v.currentPassword)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { currentPassword: "Mật khẩu hiện tại không đúng" } };
  }
  ctx.db.userPasswords[ctx.user.id] = hashUserPassword(v.newPassword);
  recordAudit(ctx.db, {
    userId: ctx.user.id,
    action: "user.password.change",
    entityType: "user",
    entityId: ctx.user.id,
    summary: "Đổi mật khẩu tài khoản",
    before: null,
    after: null,
  });
  return { ok: true, data: undefined };
}

/** Quản trị đặt lại mật khẩu cho tài khoản khác */
export function resetUserPassword(ctx: Ctx, userId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "system.admin");
  const user = ctx.db.users.find((u) => u.id === userId);
  if (!user) throw new NotFoundError("Không tìm thấy người dùng.");
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  ctx.db.userPasswords[user.id] = hashUserPassword(parsed.data.newPassword);
  recordAudit(ctx.db, {
    userId: ctx.user.id,
    action: "user.password.reset",
    entityType: "user",
    entityId: user.id,
    summary: `Đặt lại mật khẩu tài khoản ${user.username}`,
    before: null,
    after: null,
  });
  return { ok: true, data: undefined };
}
