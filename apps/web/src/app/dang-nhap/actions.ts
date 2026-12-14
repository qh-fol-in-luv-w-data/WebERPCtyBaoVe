"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@/lib/domain/types";
import { withCtx } from "@/lib/data/action";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { changeOwnPassword, signInWithCredentials } from "@/lib/data/auth";
import { getDb, getNow } from "@/lib/mock/store";

export async function homeFor(role: RoleCode): Promise<string> {
  return role === "guard" ? "/m" : "/tong-quan";
}

export async function loginAs(formData: FormData) {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const res = signInWithCredentials(getDb(), username, password, getNow());
  if (!res.ok) {
    const code = res.error === "empty" ? "thieu" : res.error === "locked" ? "khoa" : "sai";
    redirect(`/dang-nhap?loi=${code}`);
  }
  const user = res.user;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  jar.delete(SCOPE_COOKIE);
  redirect(await homeFor(user.role));
}

export async function logout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SCOPE_COOKIE);
  redirect("/dang-nhap");
}

export async function changeOwnPasswordAction(values: Record<string, unknown>) {
  return withCtx((ctx) => changeOwnPassword(ctx, values));
}
