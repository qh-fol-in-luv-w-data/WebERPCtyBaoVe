import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, narrowScope, parseScopeKey, type Permission } from "@/lib/domain/permissions";
import type { AppUser, Scope } from "@/lib/domain/types";
import { getDb } from "@/lib/mock/store";
import { userForSession } from "./auth";
import { siteBranch } from "./scope";

export const SESSION_COOKIE = "weberp_uid";
export const SCOPE_COOKIE = "weberp_scope";

export async function getCurrentUser(): Promise<AppUser | null> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  return userForSession(getDb(), id);
}

export async function requireUser(perm?: Permission): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  if (perm && !can(user, perm)) redirect("/khong-co-quyen");
  return user;
}

export async function getViewScope(user: AppUser): Promise<Scope> {
  const raw = (await cookies()).get(SCOPE_COOKIE)?.value;
  const db = getDb();
  return narrowScope(user.scope, raw ? parseScopeKey(raw) : null, (id) => siteBranch(db, id));
}
