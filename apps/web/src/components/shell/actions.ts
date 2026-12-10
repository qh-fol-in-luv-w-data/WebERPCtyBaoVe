"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { parseScopeKey } from "@/lib/domain/permissions";
import { SCOPE_COOKIE } from "@/lib/data/session";

export async function setViewScope(key: string) {
  if (!parseScopeKey(key)) return;
  (await cookies()).set(SCOPE_COOKIE, key, { httpOnly: true, sameSite: "lax", path: "/" });
  revalidatePath("/", "layout");
}
