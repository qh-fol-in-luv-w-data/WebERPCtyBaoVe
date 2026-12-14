import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { UrlDate, UrlSelect } from "@/components/patterns/url-filters";
import { EXCEPTION_LABEL, listAttendance, type AttendanceFilter } from "@/lib/data/attendance";
import { getCtx } from "@/lib/data/context";
import { employeesInScope, sitesInScope } from "@/lib/data/scope";
import type { AttendanceException } from "@/lib/domain/attendance";
import { can } from "@/lib/domain/permissions";
import { addDays, isRealDate, toVnDate } from "@/lib/domain/time";
import type { AttendanceStatus } from "@/lib/domain/types";
import { AttendanceTable } from "./attendance-table";
import { ATTENDANCE_STATUS_META } from "./attendance-status";
import { ManualDialog } from "./manual-dialog";

export const metadata = { title: "Chấm công" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; mt?: string; tt?: string; nl?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("attendance.read");
  const today = toVnDate(ctx.now);
  const from = sp.tu && isRealDate(sp.tu) ? sp.tu : addDays(today, -6);
  const to = sp.den && isRealDate(sp.den) ? sp.den : today;
  const sites = sitesInScope(ctx.db, ctx.scope);
  const filter: AttendanceFilter = {
    from, to, siteId: sites.some((s) => s.id === sp.mt) ? sp.mt : undefined,
    status: sp.tt && sp.tt in ATTENDANCE_STATUS_META ? (sp.tt as AttendanceStatus) : undefined,
    exception: sp.nl && sp.nl in EXCEPTION_LABEL ? (sp.nl as AttendanceException) : undefined,
  };
  const rows = listAttendance(ctx, filter);
  const count = (s: AttendanceStatus) => rows.filter((r) => r.status === s).length;
  const withException = (e: AttendanceException) => rows.filter((r) => r.exceptions.includes(e)).length;
  const canRecord = can(ctx.user, "attendance.record");
  const shifts = canRecord ? ctx.db.shiftAssignments.filter((a) => a.status === "planned" && a.shiftDate >= addDays(today, -3) && a.shiftDate <= today && sites.some((s) => s.id === a.siteId)
    && ctx.db.rosters.some((r) => r.id === a.rosterId && r.status === "published")
    && !ctx.db.attendance.some((r) => r.shiftAssignmentId === a.id && r.status !== "rejected")).map((a) => {
    const e = ctx.db.employees.find((x) => x.id === a.employeeId);
    const t = ctx.db.shiftTemplates.find((x) => x.id === a.shiftTemplateId);
    return { value: a.id, label: `${e?.fullName ?? ""} · ${a.shiftDate.slice(8, 10)}/${a.shiftDate.slice(5, 7)} · ${t?.code ?? ""} ${t?.startTime ?? ""}–${t?.endTime ?? ""}` };
  }) : [];
  return (
    <>
      <PageHeader proposed title="Chấm công" description="Bảo vệ vào/ra ca trên app. Chỉ huy duyệt công, kế toán duyệt lương. Bấm một dòng để xem chi tiết."
        actions={canRecord ? <ManualDialog options={{
          today, shifts, sites: sites.map((s) => ({ value: s.id, label: s.name })),
          employees: employeesInScope(ctx.db, ctx.scope).filter((e) => e.status !== "terminated").map((e) => ({ value: e.id, label: `${e.fullName} (${e.code})` })),
        }} /> : undefined} />
      <div className="flex flex-wrap items-end gap-3">
        <UrlDate param="tu" label="Từ ngày" value={from} />
        <UrlDate param="den" label="Đến ngày" value={to} />
        <UrlSelect param="mt" label="Mục tiêu" value={filter.siteId ?? ""} allLabel="Mọi mục tiêu" options={sites.map((s) => ({ value: s.id, label: s.name }))} />
        <UrlSelect param="tt" label="Trạng thái" value={filter.status ?? ""} allLabel="Mọi trạng thái" options={Object.entries(ATTENDANCE_STATUS_META).map(([value, m]) => ({ value, label: m.label }))} />
        <UrlSelect param="nl" label="Ngoại lệ" value={filter.exception ?? ""} allLabel="Mọi bản" options={Object.entries(EXCEPTION_LABEL).map(([value, label]) => ({ value, label }))} />
      </div>
      <KpiStrip label="Bản chấm công trong khoảng" items={[
        { id: "cho-cong", label: "Chờ duyệt công", value: String(count("pending")), primary: true, tone: "pending-sync" },
        { id: "cho-luong", label: "Chờ duyệt lương", value: String(count("time_approved")), tone: "late" },
        { id: "thieu-gio-ra", label: "Thiếu giờ ra", value: String(withException("missing_checkout")), tone: "missed" },
        { id: "vao-tre", label: "Vào trễ", value: String(withException("late")), tone: "late" },
      ]} />
      <AttendanceTable rows={rows} can={{ record: canRecord, approveTime: can(ctx.user, "attendance.approve_time"), approvePay: can(ctx.user, "attendance.approve_pay") }} />
    </>
  );
}
