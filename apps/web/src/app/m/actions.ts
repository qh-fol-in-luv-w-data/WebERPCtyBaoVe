"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";

export async function mobileLogin(formData: FormData) {
  const user = getDb().users.find((u) => u.id === String(formData.get("userId") ?? ""));
  if (!user || !can(user, "patrol.submit") || user.scope.type !== "site") redirect("/m/dang-nhap");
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
