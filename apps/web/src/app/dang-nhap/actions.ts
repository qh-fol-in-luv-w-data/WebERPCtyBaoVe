"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@/lib/domain/types";
import { withCtx } from "@/lib/data/action";
import { getCurrentUser, issueSessionCookie, SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { changeOwnPassword, signInWithCredentials } from "@/lib/data/auth";
import { getDb, getNow } from "@/lib/mock/store";
import { isMobileRequest } from "@/lib/server/device";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";
import { checkLoginRateLimit, clearLoginFailures, clientIpFromHeaders, recordLoginFailure } from "@/lib/server/rate-limit";

export async function homeFor(role: RoleCode, mobile: boolean = false): Promise<string> {
  if (role === "guard") return "/m";
  if (role === "site_commander" && mobile) return "/m";
  return "/tong-quan";
}

export async function loginAs(formData: FormData) {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const hdrs = await headers();
  const bypassLimit = process.env.E2E === "1";
  const rateKeys = [`ip:${clientIpFromHeaders(hdrs)}`, `user:${username.trim().toLowerCase()}`];

  if (!bypassLimit && !checkLoginRateLimit(rateKeys).allowed) {
    redirect("/dang-nhap?loi=gioihan");
  }

  const db = await ensureDbReady();
  const now = getNow();
  const res = signInWithCredentials(db, username, password, now);
  if (!res.ok) {
    if (!bypassLimit && res.error !== "empty") recordLoginFailure(rateKeys);
    const code = res.error === "empty" ? "thieu" : res.error === "locked" ? "khoa" : "sai";
    redirect(`/dang-nhap?loi=${code}`);
  }

  clearLoginFailures(rateKeys);
  const user = res.user;
  const jar = await cookies();
  issueSessionCookie(jar, user.id, db, now);
  jar.delete(SCOPE_COOKIE);
  await persistDb(db);
  redirect(await homeFor(user.role, isMobileRequest(hdrs)));
}

export async function logout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SCOPE_COOKIE);
  redirect("/dang-nhap");
}

export async function changeOwnPasswordAction(values: Record<string, unknown>) {
  const actingUser = await getCurrentUser();
  const res = await withCtx((ctx) => changeOwnPassword(ctx, values));
  if (res.ok && actingUser) {
    issueSessionCookie(await cookies(), actingUser.id, getDb(), getNow());
  }
  return res;
}
