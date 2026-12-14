import Link from "next/link";
import { CalendarRange, Inbox } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { dayLabel, weekRangeLabel } from "@/components/shift/shift-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listRosterWeeks, openAbsences } from "@/lib/data/rosters";
import { listLeaveRequests, listSwapRequests } from "@/lib/data/shift-requests";
import { formatDateTime } from "@/lib/domain/format";
import { addDays, isRealDate, toVnDate, weekStartOf } from "@/lib/domain/time";
import { RosterTable } from "./roster-table";

export const metadata = { title: "Phân ca" };

export default async function ShiftPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const { tuan } = await searchParams;
  const ctx = await getCtx("shift.read");
  const current = weekStartOf(toVnDate(ctx.now));
  const baseWeeks = [-4, -3, -2, -1, 0, 1, 2].map((n) => addDays(current, 7 * n));
  const week = tuan && isRealDate(tuan) && weekStartOf(tuan) === tuan ? tuan : current;
  const weeks = baseWeeks.includes(week) ? baseWeeks : [...baseWeeks, week].sort();
  const rows = listRosterWeeks(ctx, week);
  const absences = openAbsences(ctx);
  const pending = listLeaveRequests(ctx, { status: "pending" }).length + listSwapRequests(ctx, { status: "accepted" }).length;
  const published = rows.filter((r) => r.status === "published").length;
  const totalShifts = rows.reduce((n, r) => n + r.shifts, 0);
  const totalGaps = rows.reduce((n, r) => n + r.gaps, 0);
  return (
    <>
      <PageHeader proposed title="Phân ca" description="Lịch trực theo tuần của từng mục tiêu. Bảo vệ chỉ thấy lịch đã công bố."
        actions={<Button asChild variant="outline"><Link href="/phan-ca/don"><Inbox aria-hidden className="size-4" />Đơn nghỉ và nhường ca{pending > 0 ? ` (${pending})` : ""}</Link></Button>} />
      <UrlSelect param="tuan" label="Tuần" value={week} options={weeks.map((w) => ({ value: w, label: `${weekRangeLabel(w)}${w === current ? " (tuần này)" : ""}` }))} />
      {rows.length === 0 ? <EmptyState icon={CalendarRange} title="Không có mục tiêu nào" description="Không có mục tiêu đang hoạt động trong phạm vi xem." /> : (<>
        <KpiStrip label="Tình hình lịch tuần" items={[
          { id: "so-ca", label: "Số ca tuần này", value: String(totalShifts), context: `${published}/${rows.length} mục tiêu đã công bố`, primary: true },
          { id: "ca-trong", label: "Ca trống", value: String(totalGaps), tone: "late", alert: totalGaps > 0 },
          { id: "vang", label: "Ca vắng chưa thay", value: String(absences.length), tone: "missed", alert: absences.some((a) => a.overdue) },
          { id: "don-cho", label: "Đơn chờ duyệt", value: String(pending), tone: "pending-sync", href: "/phan-ca/don" },
        ]} />
        <RosterTable rows={rows} weekStart={week} />
      </>)}
      {absences.length > 0 && (
        <SectionCard id="ca-vang" title={`Ca vắng chưa có người thay (${absences.length})`} description="Công ty cam kết có người thay trong 24 giờ.">
          <SimpleTable caption="Ca vắng chưa có người thay" columns={["Mục tiêu", "Ngày", "Ca", "Người vắng", "Đánh vắng lúc", "Tình trạng"]} empty=""
            rows={absences.map(({ assignment: a, siteName, overdue }) => ({ key: a.id, cells: [
              <Link key="l" className="font-medium text-accent-foreground hover:underline" href={`/phan-ca/${a.siteId}/${weekStartOf(a.shiftDate)}`}>{siteName}</Link>,
              dayLabel(a.shiftDate), `${a.templateCode} ${a.timeLabel}`, a.employeeName, a.absentAt ? formatDateTime(a.absentAt) : "—",
              <StatusChip key="s" tone={overdue ? "missed" : "late"} label={overdue ? "Quá 24 giờ" : "Đang tìm người"} />,
            ] }))} />
        </SectionCard>
      )}
    </>
  );
}
