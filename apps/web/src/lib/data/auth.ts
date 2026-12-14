import { scryptSync, timingSafeEqual } from "node:crypto";
import { toIsoVn } from "@/lib/domain/time";
import type { AppUser, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";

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

function verifyPassword(username: string, inputPassword: string): boolean {
  const key = username.toLowerCase();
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
  if (!user || !verifyPassword(user.username, password)) return { ok: false, error: "invalid" };
  if (user.status === "locked") return { ok: false, error: "locked" };
  if (checkUser && !checkUser(user)) return { ok: false, error: "forbidden" };
  const res = signIn(db, user.id, now);
  if (!res.ok) return { ok: false, error: res.error === "locked" ? "locked" : "invalid" };
  return res;
}
