"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { signIn } from "@/lib/data/auth";
import { getDb, getNow } from "@/lib/mock/store";

export async function mobileLogin(formData: FormData) {
  const db = getDb();
  const candidate = db.users.find((u) => u.id === String(formData.get("userId") ?? ""));
  if (!candidate || !can(candidate, "patrol.submit") || candidate.scope.type !== "site") redirect("/m/dang-nhap");
  const res = signIn(db, candidate.id, getNow());
  if (!res.ok) redirect("/m/dang-nhap?loi=khoa");
  const user = res.user;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  jar.delete(SCOPE_COOKIE);
  redirect("/m");
}

export async function mobileLogout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SCOPE_COOKIE);
  redirect("/m/dang-nhap");
}
