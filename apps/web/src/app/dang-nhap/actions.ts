"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@/lib/domain/types";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { signIn } from "@/lib/data/auth";
import { getDb, getNow } from "@/lib/mock/store";

export async function homeFor(role: RoleCode): Promise<string> {
  return role === "guard" ? "/m" : "/tong-quan";
}

export async function loginAs(formData: FormData) {
  const res = signIn(getDb(), String(formData.get("userId") ?? ""), getNow());
  if (!res.ok) redirect(res.error === "locked" ? "/dang-nhap?loi=khoa" : "/dang-nhap");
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
