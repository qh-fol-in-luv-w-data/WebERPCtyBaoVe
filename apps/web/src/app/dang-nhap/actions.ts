"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@/lib/domain/types";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { getDb } from "@/lib/mock/store";

export async function homeFor(role: RoleCode): Promise<string> {
  return role === "guard" ? "/m" : "/tong-quan";
}

export async function loginAs(formData: FormData) {
  const userId = String(formData.get("userId") ?? "");
  const user = getDb().users.find((u) => u.id === userId);
  if (!user) redirect("/dang-nhap");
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
