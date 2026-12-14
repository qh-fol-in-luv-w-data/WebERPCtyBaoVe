import Link from "next/link";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { ASSIGNMENT_STATUS_META, dayLabel } from "@/components/shift/shift-status";
import type { recentShiftsOf } from "@/lib/data/attendance";
import { formatDate, formatTime } from "@/lib/domain/format";
import { ATTENDANCE_STATUS_META, hoursLabel } from "@/app/(admin)/cham-cong/attendance-status";

/** Hồ sơ nhân viên, tab Công tác: 7 ca gần nhất và 7 lần chấm công gần nhất */
export function ShiftSection({ employeeId, data, period }: { employeeId: string; data: ReturnType<typeof recentShiftsOf> | null; period: string }) {
  if (!data) return null;
  return (
    <SectionCard id="lich-ca" title="Lịch ca & chấm công gần đây (Đề xuất)" action={<Link className="text-sm text-accent-foreground hover:underline" href={`/cham-cong/bang-cong/${employeeId}?ky=${period}`}>Xem bảng công</Link>}>
      <div className="grid gap-4 xl:grid-cols-2">
        <SimpleTable caption="7 ca gần nhất" columns={["Ngày", "Mục tiêu", "Ca", "Trạng thái"]} empty="Chưa có ca trực."
          rows={data.shifts.map((s) => ({ key: s.id, cells: [dayLabel(s.date), s.siteName, s.label, <StatusChip key="s" {...ASSIGNMENT_STATUS_META[s.status]} />] }))} />
        <SimpleTable caption="7 lần chấm công gần nhất" columns={["Ngày", "Vào – ra", "Giờ công", "Trạng thái"]} empty="Chưa có lần chấm công nào."
          rows={data.records.map((r) => ({ key: r.id, cells: [formatDate(r.workDate), `${formatTime(r.checkInAt)} – ${r.checkOutAt ? formatTime(r.checkOutAt) : "…"}`, hoursLabel(r.totalMinutes), <StatusChip key="s" {...ATTENDANCE_STATUS_META[r.status]} />] }))} />
      </div>
    </SectionCard>
  );
}
