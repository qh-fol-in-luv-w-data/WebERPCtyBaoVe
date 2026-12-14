import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, narrowScope, parseScopeKey, type Permission } from "@/lib/domain/permissions";
import type { AppUser, Scope } from "@/lib/domain/types";
import { getNow, type Db } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";
import { createSessionToken, passwordVersion, resolveSessionUserId } from "@/lib/server/session-token";
import { userForSession } from "./auth";
import { siteBranch } from "./scope";

export const SESSION_COOKIE = "weberp_uid";
export const SCOPE_COOKIE = "weberp_scope";

export function sessionCookieOptions() {
  const secure =
    process.env.COOKIE_SECURE === "1" ||
    (process.env.NODE_ENV === "production" && process.env.E2E !== "1" && process.env.COOKIE_SECURE !== "0");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure,
  };
}

export function issueSessionCookie(
  jar: Awaited<ReturnType<typeof cookies>>,
  userId: string,
  db: Pick<Db, "userPasswords">,
  now: Date = new Date(),
): void {
  const token = createSessionToken(userId, passwordVersion(db, userId), now);
  jar.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const db = await ensureDbReady();
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  const id = resolveSessionUserId(raw, db, getNow());
  return userForSession(db, id ?? undefined);
}

export async function requireUser(perm?: Permission): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  if (perm && !can(user, perm)) redirect("/khong-co-quyen");
  return user;
}

export async function getViewScope(user: AppUser): Promise<Scope> {
  const db = await ensureDbReady();
  const raw = (await cookies()).get(SCOPE_COOKIE)?.value;
  return narrowScope(user.scope, raw ? parseScopeKey(raw) : null, (id) => siteBranch(db, id));
}
