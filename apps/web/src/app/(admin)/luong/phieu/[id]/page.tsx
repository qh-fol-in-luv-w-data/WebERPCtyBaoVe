import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { periodLabel } from "@/components/payroll/payroll-status";
import { PayslipView } from "@/components/payroll/payslip-view";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPayslip } from "@/lib/data/payslips";
import { PrintButton } from "./print-button";

export const metadata = { title: "Phiếu lương" };

export default async function PayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("payroll.read");
  const d = guardPage(() => getPayslip(ctx, decodeURIComponent(id)));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm print:hidden">
        <Link href="/luong" className="text-accent-foreground hover:underline">Kỳ lương</Link><span className="text-muted-foreground"> / </span>
        <Link href={`/luong/${d.periodCode}`} className="text-accent-foreground hover:underline">{d.periodCode}</Link><span className="text-muted-foreground"> / {d.employee.code}</span>
      </nav>
      <div className="print:hidden"><PageHeader title={`Phiếu lương ${d.employee.name}`} description={`${periodLabel(d.periodCode)}${d.periodStatus === "locked" ? "" : " · kỳ chưa khóa, số liệu còn có thể đổi"}`} actions={<PrintButton />} /></div>
      <PayslipView detail={d} variant="web" />
    </>
  );
}
