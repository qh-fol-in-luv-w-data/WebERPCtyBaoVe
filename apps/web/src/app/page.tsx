import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/data/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(!user ? "/dang-nhap" : user.role === "guard" ? "/m" : "/tong-quan");
}
