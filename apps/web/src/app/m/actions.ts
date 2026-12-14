"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { issueSessionCookie, SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { signInWithCredentials } from "@/lib/data/auth";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";
import { checkLoginRateLimit, clearLoginFailures, clientIpFromHeaders, recordLoginFailure } from "@/lib/server/rate-limit";

export async function mobileLogin(formData: FormData) {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const hdrs = await headers();
  const bypassLimit = process.env.E2E === "1";
  const rateKeys = [`ip:${clientIpFromHeaders(hdrs)}`, `user:${username.trim().toLowerCase()}`];

  if (!bypassLimit && !checkLoginRateLimit(rateKeys).allowed) {
    redirect("/m/dang-nhap?loi=gioihan");
  }

  const db = await ensureDbReady();
  const now = getNow();
  const res = signInWithCredentials(
    db,
    username,
    password,
    now,
    (u) => can(u, "patrol.submit") && u.scope.type === "site",
  );
  if (!res.ok) {
    if (!bypassLimit && res.error !== "empty") recordLoginFailure(rateKeys);
    const code = res.error === "empty" ? "thieu"
      : res.error === "locked" ? "khoa"
        : res.error === "forbidden" ? "quyen"
          : "sai";
    redirect(`/m/dang-nhap?loi=${code}`);
  }
  clearLoginFailures(rateKeys);
  const user = res.user;
  const jar = await cookies();
  issueSessionCookie(jar, user.id, db, now);
  jar.delete(SCOPE_COOKIE);
  await persistDb(db);
  redirect("/m");
}

export async function mobileLogout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SCOPE_COOKIE);
  redirect("/m/dang-nhap");
}
