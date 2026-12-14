import { addDays, vnDateTime } from "./time";
import type { ID, ISODate } from "./types";

/** Tham khảo BLLĐ 2019 (Điều 105, 109, 111) – chờ pháp chế xác nhận (NFR-3) */
export const MIN_REST_BETWEEN_SHIFTS_H = 12;
export const MIN_WEEKLY_REST_H = 24;
export const NORMAL_WEEK_HOURS = 48;

const H = 3_600_000;

export interface ShiftTime { startTime: string; endTime: string; isOvernight: boolean }

export function shiftWindow(t: ShiftTime, date: ISODate): { start: Date; end: Date } {
  return { start: vnDateTime(date, t.startTime), end: vnDateTime(t.isOvernight ? addDays(date, 1) : date, t.endTime) };
}

export interface PlannedShift { id: ID; employeeId: ID; siteId: ID; shiftDate: ISODate; templateId: ID; start: Date; end: Date; breakMinutes: number }
export type RosterIssueCode = "overlap" | "rest" | "weekly_rest" | "week_hours" | "cert" | "leave" | "understaffed" | "not_member";
export interface RosterIssue { code: RosterIssueCode; severity: "error" | "warning"; employeeId: ID | null; shiftIds: ID[]; date: ISODate | null; message: string }

export interface RosterCheckInput {
  weekStart: ISODate;
  siteId: ID;
  /** Mọi ca còn hiệu lực (không vắng, không bị thay) trong tuần ±1 ngày của các nhân viên có ca ở mục tiêu này, ở mọi mục tiêu */
  shifts: readonly PlannedShift[];
  requirements: readonly { templateId: ID; daysOfWeek: readonly number[]; headcount: number; effectiveFrom?: ISODate; effectiveTo?: ISODate | null }[];
  /** Đơn nghỉ đã duyệt */
  leaves: readonly { employeeId: ID; fromDate: ISODate; toDate: ISODate }[];
  /** Ngày hết hạn chứng chỉ NVBV (null = không có chứng chỉ) */
  certExpiry: ReadonlyMap<ID, ISODate | null>;
  /** Nhân viên đang được điều động tới mục tiêu này */
  members: ReadonlySet<ID>;
  names: ReadonlyMap<ID, string>;
}

/** Lỗi xung đột giờ, thiếu nghỉ 12h giữa ca, và thiếu 24h nghỉ liền trong tuần cho một nhân viên ở tuần `weekStart` (tính mọi mục tiêu). */
export function employeeScheduleErrors(list: readonly PlannedShift[], weekStart: ISODate, employeeId: ID, empName: string, scopeShifts?: ReadonlySet<PlannedShift>): RosterIssue[] {
  const out: RosterIssue[] = [];
  const sorted = [...list].sort((a, b) => a.start.getTime() - b.start.getTime());
  for (let k = 1; k < sorted.length; k++) {
    const a = sorted[k - 1]!, b = sorted[k]!;
    if (scopeShifts && !scopeShifts.has(a) && !scopeShifts.has(b)) continue;
    const gap = b.start.getTime() - a.end.getTime();
    if (gap < 0) out.push({ code: "overlap", severity: "error", employeeId, shiftIds: [a.id, b.id], date: b.shiftDate, message: `${empName} có hai ca trùng giờ.` });
    else if (gap < MIN_REST_BETWEEN_SHIFTS_H * H) out.push({ code: "rest", severity: "error", employeeId, shiftIds: [a.id, b.id], date: b.shiftDate, message: `${empName} chỉ nghỉ ${Math.floor(gap / H)} giờ giữa hai ca (cần ít nhất ${MIN_REST_BETWEEN_SHIFTS_H} giờ).` });
  }
  const weekFrom = vnDateTime(weekStart, "00:00").getTime(), weekTo = vnDateTime(addDays(weekStart, 7), "00:00").getTime();
  const inside = sorted.filter((s) => s.end.getTime() > weekFrom && s.start.getTime() < weekTo);
  if (inside.length > 0) {
    let cursor = weekFrom, maxGap = 0;
    for (const s of inside) { maxGap = Math.max(maxGap, s.start.getTime() - cursor); cursor = Math.max(cursor, s.end.getTime()); }
    maxGap = Math.max(maxGap, weekTo - cursor);
    if (maxGap < MIN_WEEKLY_REST_H * H) out.push({ code: "weekly_rest", severity: "error", employeeId, shiftIds: [...(scopeShifts ?? inside)].map((s) => s.id), date: null, message: `${empName} không có ${MIN_WEEKLY_REST_H} giờ nghỉ liền trong tuần.` });
  }
  return out;
}

/** Kiểm lịch trực tuần của một mục tiêu (Q-P3). Có lỗi mức "error" thì không công bố được. */
export function rosterIssues(i: RosterCheckInput): RosterIssue[] {
  const out: RosterIssue[] = [];
  const weekEnd = addDays(i.weekStart, 6);
  const inWeek = (d: ISODate) => d >= i.weekStart && d <= weekEnd;
  const name = (id: ID) => i.names.get(id) ?? id;
  const byEmp = new Map<ID, PlannedShift[]>();
  for (const s of i.shifts) byEmp.set(s.employeeId, [...(byEmp.get(s.employeeId) ?? []), s]);

  for (const [emp, list] of byEmp) {
    const own = list.filter((s) => s.siteId === i.siteId && inWeek(s.shiftDate));
    if (own.length === 0) continue;
    out.push(...employeeScheduleErrors(list, i.weekStart, emp, name(emp), new Set(own)));
    const weekFrom = vnDateTime(i.weekStart, "00:00").getTime(), weekTo = vnDateTime(addDays(i.weekStart, 7), "00:00").getTime();
    const worked = list.filter((s) => s.end.getTime() > weekFrom && s.start.getTime() < weekTo)
      .reduce((n, s) => n + (Math.min(s.end.getTime(), weekTo) - Math.max(s.start.getTime(), weekFrom)) / 60_000 - s.breakMinutes, 0);
    if (worked > NORMAL_WEEK_HOURS * 60) out.push({ code: "week_hours", severity: "warning", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} làm ${Math.round(worked / 60)} giờ trong tuần; phần vượt ${NORMAL_WEEK_HOURS} giờ là làm thêm.` });
    for (const s of own) {
      const exp = i.certExpiry.get(emp) ?? null;
      if (exp === null || exp < s.shiftDate) out.push({ code: "cert", severity: "error", employeeId: emp, shiftIds: [s.id], date: s.shiftDate, message: exp === null ? `${name(emp)} chưa có chứng chỉ nghiệp vụ bảo vệ.` : `Chứng chỉ nghiệp vụ của ${name(emp)} hết hạn trước ngày trực.` });
      if (i.leaves.some((l) => l.employeeId === emp && l.fromDate <= s.shiftDate && s.shiftDate <= l.toDate)) out.push({ code: "leave", severity: "error", employeeId: emp, shiftIds: [s.id], date: s.shiftDate, message: `${name(emp)} có đơn nghỉ đã duyệt ngày này.` });
    }
    if (!i.members.has(emp)) out.push({ code: "not_member", severity: "warning", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} chưa được điều động tới mục tiêu này.` });
  }

  for (let d = 0; d < 7; d++) {
    const date = addDays(i.weekStart, d);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const r of i.requirements) {
      if (!r.daysOfWeek.includes(dow)) continue;
      if ((r.effectiveFrom && date < r.effectiveFrom) || (r.effectiveTo !== null && r.effectiveTo !== undefined && date > r.effectiveTo)) continue;
      const have = i.shifts.filter((s) => s.siteId === i.siteId && s.shiftDate === date && s.templateId === r.templateId).length;
      if (have < r.headcount) out.push({ code: "understaffed", severity: "warning", employeeId: null, shiftIds: [], date, message: `Thiếu ${r.headcount - have} người.` });
    }
  }
  return out;
}

export const canPublish = (issues: readonly RosterIssue[]) => issues.every((x) => x.severity !== "error");

export interface ReplacementCandidate { employeeId: ID; fullName: string; member: boolean; weekMinutes: number; blocking: RosterIssueCode[]; geoScore?: 0 | 1 | 2; geoLabel?: string | null }

/**
 * Xếp hạng người thay (Q-P6): bỏ người có lỗi chặn nếu nhận ca này; còn lại ưu tiên người thuộc mục tiêu,
 * cùng khu vực địa lý, rồi ít giờ trong tuần, rồi tên.
 */
export function rankReplacements(cands: readonly ReplacementCandidate[]): ReplacementCandidate[] {
  return cands.filter((c) => c.blocking.length === 0)
    .sort((a, b) => Number(b.member) - Number(a.member) || (b.geoScore ?? 0) - (a.geoScore ?? 0) || a.weekMinutes - b.weekMinutes || a.fullName.localeCompare(b.fullName, "vi"));
}

/** Giờ cam kết thay người (website Công ty: 24 giờ). Tính từ lúc đánh vắng tới lúc có người nhận ca thay. */
export const REPLACEMENT_SLA_H = 24;
export function replacementOverdue(absentAt: Date, replacedAt: Date | null, now: Date): boolean {
  return (replacedAt ?? now).getTime() - absentAt.getTime() > REPLACEMENT_SLA_H * H;
}
