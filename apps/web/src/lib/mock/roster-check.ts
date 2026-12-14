import { shiftWindow, type PlannedShift, type RosterCheckInput } from "@/lib/domain/shift";
import { addDays } from "@/lib/domain/time";
import type { ID, ISODate, ShiftAssignment } from "@/lib/domain/types";
import type { Db } from "./store";

export function toPlanned(a: Pick<ShiftAssignment, "id" | "employeeId" | "siteId" | "shiftDate" | "shiftTemplateId" | "plannedStart" | "plannedEnd" | "breakMinutes">): PlannedShift {
  return { id: a.id, employeeId: a.employeeId, siteId: a.siteId, shiftDate: a.shiftDate, templateId: a.shiftTemplateId, start: new Date(a.plannedStart), end: new Date(a.plannedEnd), breakMinutes: a.breakMinutes };
}

/** Giờ bắt đầu/kết thúc của một ca theo ca mẫu (giờ VN) */
export function plannedTimes(db: Pick<Db, "shiftTemplates">, templateId: ID, date: ISODate): { start: Date; end: Date; breakMinutes: number } {
  const t = db.shiftTemplates.find((x) => x.id === templateId);
  if (!t) throw new Error(`Không có ca mẫu ${templateId}`);
  return { ...shiftWindow(t, date), breakMinutes: t.breakMinutes };
}

/**
 * Dựng đầu vào kiểm lịch (luật P3) cho một mục tiêu, một tuần: ca còn hiệu lực của mọi người có ca ở mục tiêu này,
 * ở mọi mục tiêu, trong tuần ±1 ngày; đơn nghỉ đã duyệt; hạn chứng chỉ; thành viên đang điều động.
 * `extra.add` thêm ca giả định (thử xếp), `extra.removeIds` bỏ ca (thử đổi người).
 */
export function rosterCheckInput(db: Db, siteId: ID, weekStart: ISODate, extra: { add?: PlannedShift[]; removeIds?: ID[] } = {}): RosterCheckInput {
  const from = addDays(weekStart, -1), to = addDays(weekStart, 7);
  const removed = new Set(extra.removeIds ?? []);
  const live = db.shiftAssignments.filter((a) => a.status === "planned" && !removed.has(a.id) && a.shiftDate >= from && a.shiftDate <= to).map(toPlanned);
  const all = [...live, ...(extra.add ?? [])];
  const emps = new Set(all.filter((s) => s.siteId === siteId && s.shiftDate >= weekStart && s.shiftDate <= addDays(weekStart, 6)).map((s) => s.employeeId));
  const certExpiry = new Map<ID, ISODate | null>();
  for (const id of emps) {
    const certs = db.qualifications.filter((q) => q.employeeId === id && q.qualType === "security_guard_cert");
    certExpiry.set(id, certs.length ? certs.map((q) => q.expiryDate ?? "9999-12-31").sort().at(-1)! : null);
  }
  return {
    weekStart, siteId,
    shifts: all.filter((s) => emps.has(s.employeeId)),
    requirements: db.staffing.filter((r) => r.siteId === siteId && r.effectiveFrom <= addDays(weekStart, 6) && (r.effectiveTo === null || r.effectiveTo >= weekStart))
      .map((r) => ({ templateId: r.shiftTemplateId, daysOfWeek: r.daysOfWeek, headcount: r.headcount, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo })),
    leaves: db.leaveRequests.filter((l) => l.status === "approved").map((l) => ({ employeeId: l.employeeId, fromDate: l.startDate, toDate: l.endDate })),
    certExpiry,
    members: new Set(db.assignments.filter((a) => a.siteId === siteId && a.startDate <= addDays(weekStart, 6) && (a.endDate === null || a.endDate >= weekStart)).map((a) => a.employeeId)),
    names: new Map(db.employees.map((e) => [e.id, e.fullName])),
  };
}
