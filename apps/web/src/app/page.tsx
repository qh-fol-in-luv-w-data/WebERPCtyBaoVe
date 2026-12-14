import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { homeFor } from "@/app/dang-nhap/actions";
import { getCurrentUser } from "@/lib/data/session";
import { isMobileRequest } from "@/lib/server/device";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  const mobile = isMobileRequest(await headers());
  redirect(await homeFor(user.role, mobile));
}
