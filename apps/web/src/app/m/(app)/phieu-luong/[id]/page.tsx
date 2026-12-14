import Link from "next/link";
import { PayslipView } from "@/components/payroll/payslip-view";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPayslip } from "@/lib/data/payslips";

export const metadata = { title: "Phiếu lương" };

export default async function MyPayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("payslip.self");
  const d = guardPage(() => getPayslip(ctx, decodeURIComponent(id)));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/m/phieu-luong" className="inline-flex min-h-12 items-center text-accent-foreground underline">Phiếu lương</Link></nav>
      <PayslipView detail={d} variant="app" />
    </>
  );
}
