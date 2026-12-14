import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { PAYROLL_STATUS_META, periodLabel } from "@/components/payroll/payroll-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listPeriods, PERIOD_RANGE } from "@/lib/data/payroll";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { CreatePeriodButton } from "./period-actions";

export const metadata = { title: "Lương" };

export default async function PayrollPage() {
  const ctx = await getCtx("payroll.read");
  const periods = listPeriods(ctx);
  const manage = can(ctx.user, "payroll.manage");
  return (
    <>
      <PageHeader proposed title="Kỳ lương" description="Kỳ theo tháng, chốt công ngày 3 tháng sau. Tính lương lấy bản chấm công đã duyệt lương; khóa kỳ thì không sửa được nữa."
        actions={<div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/luong/cau-hinh">Cấu hình lương</Link></Button>
          {manage && <CreatePeriodButton />}
        </div>} />
      <SimpleTable caption="Các kỳ lương" columns={["Kỳ", "Từ – đến", "Ngày chốt công", "Trạng thái", "Số phiếu", "Tổng thực lĩnh"]} empty="Chưa có kỳ lương nào. Bấm Tạo kỳ để bắt đầu."
        rows={periods.map((p) => ({ key: p.id, cells: [
          <Link key="k" href={`/luong/${p.code}`} className="font-medium text-accent-foreground hover:underline">{periodLabel(p.code)}</Link>,
          PERIOD_RANGE(p), formatDate(p.cutoffDate), <StatusChip key="s" {...PAYROLL_STATUS_META[p.status]} />,
          String(p.payslipCount), <span key="t" className="tabular-nums">{p.payslipCount ? formatVnd(p.netTotalVnd) : "—"}</span>,
        ] }))} />
    </>
  );
}
