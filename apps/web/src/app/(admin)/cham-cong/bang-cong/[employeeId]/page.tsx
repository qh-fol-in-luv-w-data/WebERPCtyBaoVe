import Link from "next/link";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { UrlSelect } from "@/components/patterns/url-filters";
import { EXCEPTION_LABEL, timesheet } from "@/lib/data/attendance";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { timesheetPayslipHref } from "@/lib/data/timesheet-payslip";
import { formatDate, formatTime } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL, MINUTE_GROUPS } from "../../attendance-status";

export const metadata = { title: "Bảng công" };

export default async function TimesheetPage({ params, searchParams }: { params: Promise<{ employeeId: string }>; searchParams: Promise<{ ky?: string }> }) {
  const [{ employeeId }, { ky }] = await Promise.all([params, searchParams]);
  const ctx = await getCtx("attendance.read");
  const code = ky ?? toVnDate(ctx.now).slice(0, 7);
  const t = guardPage(() => timesheet(ctx, decodeURIComponent(employeeId), code));
  const stateLabel = { none: "chưa mở kỳ lương", open: "kỳ lương đang mở", calculated: "kỳ lương đã tính", locked: "kỳ lương đã khóa" }[t.period.status];
  const slipHref = timesheetPayslipHref(ctx, t.employeeId, code);
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/cham-cong" className="text-accent-foreground underline">Chấm công</Link><span className="text-muted-foreground"> / Bảng công</span></nav>
      <PageHeader proposed title={`Bảng công ${t.employeeName}`} description={`${t.employeeCode} · ${formatDate(t.period.startDate)} – ${formatDate(t.period.endDate)} · ${stateLabel}`}
        actions={slipHref ? <Button asChild variant="outline"><Link href={slipHref}>Phiếu lương kỳ này</Link></Button> : undefined} />
      <UrlSelect param="ky" label="Kỳ" value={code} options={t.periods.map((p) => ({ value: p, label: `Tháng ${p.slice(5, 7)}/${p.slice(0, 4)}` }))} />
      <KpiStrip label="Tổng giờ trong kỳ (không tính bản bị từ chối)" items={[
        { id: "tong", label: "Tổng giờ", value: hoursLabel(t.totalMinutes), primary: true },
        ...MINUTE_GROUPS.map((g) => ({ id: g.key, label: `Giờ ${g.label.toLowerCase()}`, value: hoursLabel(t.totals[g.key]) })),
      ]} />
      <SimpleTable caption="Các lần chấm công trong kỳ" columns={["Ngày", "Mục tiêu", "Ca", "Vào – ra", "Thường", "Đêm", "Làm thêm", "Lễ", "Ngoại lệ", "Cách chấm", "Trạng thái"]} empty="Chưa có lần chấm công nào trong kỳ."
        rows={t.rows.map((r) => ({ key: r.id, cells: [
          formatDate(r.workDate), r.siteName, r.shiftLabel ?? "Không gắn ca", `${formatTime(r.checkInAt)} – ${r.checkOutAt ? formatTime(r.checkOutAt) : "…"}`,
          ...MINUTE_GROUPS.map((g) => hoursLabel(r.minutes[g.key])), r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ") || "—", METHOD_LABEL[r.method],
          <StatusChip key="s" {...ATTENDANCE_STATUS_META[r.status]} />,
        ] }))} />
    </>
  );
}
