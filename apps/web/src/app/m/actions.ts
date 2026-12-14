"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { signInWithCredentials } from "@/lib/data/auth";
import { getDb, getNow } from "@/lib/mock/store";

export async function mobileLogin(formData: FormData) {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const res = signInWithCredentials(
    getDb(),
    username,
    password,
    getNow(),
    (u) => can(u, "patrol.submit") && u.scope.type === "site",
  );
  if (!res.ok) {
    const code = res.error === "empty" ? "thieu"
      : res.error === "locked" ? "khoa"
        : res.error === "forbidden" ? "quyen"
          : "sai";
    redirect(`/m/dang-nhap?loi=${code}`);
  }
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
