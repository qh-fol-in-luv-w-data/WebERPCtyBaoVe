import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DefinitionList } from "@/components/patterns/section-card";
import { getCtx } from "@/lib/data/context";
import { guardToday } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { mobileLogout } from "../../actions";

export const metadata = { title: "Tài khoản" };

export default async function AccountPage() {
  const ctx = await getCtx("patrol.submit");
  const t = guardPage(() => guardToday(ctx));
  return (
    <>
      <h1 className="text-xl font-semibold">Tài khoản</h1>
      <div className="rounded-xl border bg-card p-4"><DefinitionList items={[{ label: "Họ tên", value: t.userName }, { label: "Vai trò", value: t.roleLabel }, { label: "Mục tiêu", value: t.siteName }]} /></div>
      <Link href="/m/dong-bo" className="flex h-12 items-center justify-between rounded-xl border bg-card px-4">Hàng đợi đồng bộ<ChevronRight aria-hidden className="size-4" /></Link>
      <form action={mobileLogout} className="pt-4">
        <Button type="submit" variant="outline" className="h-12 w-full"><LogOut aria-hidden className="size-4" />Đăng xuất</Button>
      </form>
    </>
  );
}
