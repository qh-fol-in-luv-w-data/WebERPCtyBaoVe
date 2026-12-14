import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DefinitionList } from "@/components/patterns/section-card";
import { getCtx } from "@/lib/data/context";
import { guardToday } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { can } from "@/lib/domain/permissions";
import { mobileLogout } from "../../actions";
import { LogoutForm } from "./logout-form";

export const metadata = { title: "Tài khoản" };

export default async function AccountPage() {
  const ctx = await getCtx("patrol.submit");
  const t = guardPage(() => guardToday(ctx));
  return (
    <>
      <h1 className="text-xl font-bold">Tài khoản</h1>
      <div className="surface-frame p-4"><DefinitionList items={[{ label: "Họ tên", value: t.userName }, { label: "Vai trò", value: t.roleLabel }, { label: "Mục tiêu", value: t.siteName }]} /></div>
      {can(ctx.user, "payslip.self") && <Link href="/m/phieu-luong" className="surface-frame flex min-h-12 items-center justify-between px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">Phiếu lương<ChevronRight aria-hidden className="size-4" /></Link>}
      <Link href="/m/dong-bo" className="surface-frame flex min-h-12 items-center justify-between px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">Hàng đợi đồng bộ<ChevronRight aria-hidden className="size-4" /></Link>
      <LogoutForm action={mobileLogout} />
    </>
  );
}
