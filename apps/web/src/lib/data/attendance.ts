import { attendanceExceptions, splitMinutes, sumMinutes, type AttendanceException } from "@/lib/domain/attendance";
import { attendanceEditSchema, attendanceManualSchema, attendanceRejectSchema } from "@/lib/domain/dot3-schemas";
import { formatDate, formatTime } from "@/lib/domain/format";
import { monthPeriod } from "@/lib/domain/payroll";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AttendanceMinutes, AttendanceRecord, AttendanceStatus, AuditEntry, ID, ISODate, ISODateTime, PayrollPeriod, Scope, ShiftAssignment } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, assertSiteInScope, requirePerm } from "./guards";
import { holidaySet } from "./holidays";
import { assertPeriodOpen, lockedThrough } from "./payroll-guard";
import { employeeTarget, siteTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

/** Vào ca sớm nhất trước giờ ca (luật C5) */
export const CHECK_IN_EARLY_MIN = 30;

export const EXCEPTION_LABEL: Record<AttendanceException, string> = {
  late: "Vào trễ", early_leave: "Về sớm", missing_checkout: "Quên chấm ra", no_shift: "Không có ca", overtime: "Làm thêm", unassigned: "Chưa điều động",
};

export interface AttendanceRow {
  id: ID; employeeId: ID; employeeName: string; employeeCode: string; siteId: ID; siteName: string; workDate: ISODate;
  shiftLabel: string | null; plannedStart: ISODateTime | null; plannedEnd: ISODateTime | null;
  checkInAt: ISODateTime; checkOutAt: ISODateTime | null; method: AttendanceRecord["method"]; methodNote: string; recordedByName: string;
  minutes: AttendanceMinutes; totalMinutes: number; lateMinutes: number; earlyLeaveMinutes: number; status: AttendanceStatus; exceptions: AttendanceException[];
  rejectReason: string; returnNote: string; timeApprovedByName: string | null; payApprovedByName: string | null; locked: boolean; canWrite: boolean;
}
export interface AttendanceDetail extends AttendanceRow { activity: AuditEntry[]; userNames: Record<ID, string> }
export interface Timesheet {
  employeeId: ID; employeeName: string; employeeCode: string; period: { code: string; startDate: ISODate; endDate: ISODate; status: PayrollPeriod["status"] | "none" };
  rows: AttendanceRow[]; totals: AttendanceMinutes; totalMinutes: number; counts: Record<AttendanceStatus, number>; periods: string[];
}
export interface AttendanceFilter { from?: ISODate; to?: ISODate; siteId?: ID; status?: AttendanceStatus; exception?: AttendanceException; employeeId?: ID }

const total = (m: AttendanceMinutes) => m.regular + m.night + m.overtime + m.holiday;
const userName = (db: Db, id: ID | null) => db.users.find((u) => u.id === id)?.displayName ?? null;
const shiftOf = (db: Db, r: Pick<AttendanceRecord, "shiftAssignmentId">) => (r.shiftAssignmentId ? db.shiftAssignments.find((a) => a.id === r.shiftAssignmentId) ?? null : null);
const isLocked = (db: Db, date: ISODate) => { const t = lockedThrough(db); return t !== null && date <= t; };

function toRow(db: Db, r: AttendanceRecord, now: Date, userScope: Scope): AttendanceRow {
  const e = db.employees.find((x) => x.id === r.employeeId);
  const a = shiftOf(db, r);
  const t = a ? db.shiftTemplates.find((x) => x.id === a.shiftTemplateId) : undefined;
  const assigned = db.assignments.some((x) => x.employeeId === r.employeeId && x.siteId === r.siteId && x.startDate <= r.workDate && (x.endDate === null || x.endDate >= r.workDate));
  return {
    id: r.id, employeeId: r.employeeId, employeeName: e?.fullName ?? "", employeeCode: e?.code ?? "", siteId: r.siteId, siteName: db.sites.find((s) => s.id === r.siteId)?.name ?? "",
    workDate: r.workDate, shiftLabel: t ? `${t.code} ${t.startTime}–${t.endTime}` : null, plannedStart: a?.plannedStart ?? null, plannedEnd: a?.plannedEnd ?? null,
    checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, method: r.method, methodNote: r.methodNote, recordedByName: userName(db, r.recordedBy) ?? "",
    minutes: r.minutes, totalMinutes: total(r.minutes), lateMinutes: r.lateMinutes, earlyLeaveMinutes: r.earlyLeaveMinutes, status: r.status,
    exceptions: attendanceExceptions({ checkOutAt: r.checkOutAt ? new Date(r.checkOutAt) : null, hasShift: a !== null, plannedEnd: a ? new Date(a.plannedEnd) : null, lateMinutes: r.lateMinutes, earlyLeaveMinutes: r.earlyLeaveMinutes, overtimeMinutes: r.minutes.overtime, unassigned: !assigned }, now),
    rejectReason: r.rejectReason, returnNote: r.returnNote, timeApprovedByName: userName(db, r.timeApprovedBy), payApprovedByName: userName(db, r.payApprovedBy), locked: isLocked(db, r.workDate),
    canWrite: inScope(userScope, siteTarget(db, r.siteId)),
  };
}

/** Phạm vi đọc: người có attendance.read xem trong phạm vi; người chỉ có attendance.self xem của mình */
function readable(ctx: Ctx): (r: AttendanceRecord) => boolean {
  if (can(ctx.user, "attendance.read")) return (r) => inScope(ctx.scope, siteTarget(ctx.db, r.siteId)) || inScope(ctx.scope, employeeTarget(ctx.db, r.employeeId));
  requirePerm(ctx, "attendance.self");
  return (r) => r.employeeId === ctx.user.employeeId;
}

export function listAttendance(ctx: Ctx, filter: AttendanceFilter = {}): AttendanceRow[] {
  const ok = readable(ctx);
  const { db } = ctx;
  return db.attendance
    .filter((r) => ok(r) && (!filter.from || r.workDate >= filter.from) && (!filter.to || r.workDate <= filter.to) && (!filter.siteId || r.siteId === filter.siteId)
      && (!filter.status || r.status === filter.status) && (!filter.employeeId || r.employeeId === filter.employeeId))
    .sort((a, b) => b.checkInAt.localeCompare(a.checkInAt))
    .map((r) => toRow(db, r, ctx.now, ctx.user.scope))
    .filter((r) => !filter.exception || r.exceptions.includes(filter.exception));
}

function findRecord(ctx: Ctx, id: ID): AttendanceRecord {
  const r = ctx.db.attendance.find((x) => x.id === id);
  if (!r || !readable(ctx)(r)) throw new NotFoundError("Không tìm thấy bản chấm công.");
  return r;
}

export function getAttendance(ctx: Ctx, id: ID): AttendanceDetail {
  const r = findRecord(ctx, id);
  const activity = auditFor(ctx.db, "attendance", id);
  return { ...toRow(ctx.db, r, ctx.now, ctx.user.scope), activity, userNames: Object.fromEntries(ctx.db.users.map((u) => [u.id, u.displayName])) };
}

export function timesheet(ctx: Ctx, employeeId: ID, periodCode: string): Timesheet {
  if (can(ctx.user, "attendance.read")) assertEmployeeInScope(ctx, employeeId);
  else { requirePerm(ctx, "attendance.self"); if (employeeId !== ctx.user.employeeId) throw new ForbiddenError(); }
  const { db } = ctx;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodCode)) throw new NotFoundError("Không tìm thấy kỳ.");
  const p = monthPeriod(periodCode);
  const e = db.employees.find((x) => x.id === employeeId)!;
  const rows = db.attendance.filter((r) => r.employeeId === employeeId && r.workDate >= p.startDate && r.workDate <= p.endDate)
    .sort((a, b) => a.checkInAt.localeCompare(b.checkInAt)).map((r) => toRow(db, r, ctx.now, ctx.user.scope));
  const totals = sumMinutes(rows.filter((r) => r.status !== "rejected").map((r) => r.minutes));
  const counts = { open: 0, pending: 0, time_approved: 0, pay_approved: 0, rejected: 0 };
  for (const r of rows) counts[r.status]++;
  const periods = [...new Set([...db.payrollPeriods.map((x) => x.code), periodCode])].sort().reverse();
  return {
    employeeId, employeeName: e.fullName, employeeCode: e.code, period: { ...p, status: db.payrollPeriods.find((x) => x.code === periodCode)?.status ?? "none" },
    rows, totals, totalMinutes: total(totals), counts, periods,
  };
}

// ===== App bảo vệ: vào/ra ca =====

export interface CurrentShift {
  assignment: ShiftAssignment | null; record: AttendanceRecord | null; canCheckIn: boolean; canCheckOut: boolean; reason: string | null;
  siteName: string | null; shiftLabel: string | null;
}

function publishedShiftsOf(db: Db, employeeId: ID): ShiftAssignment[] {
  return db.shiftAssignments.filter((a) => a.employeeId === employeeId && a.status === "planned" && db.rosters.find((r) => r.id === a.rosterId)?.status === "published");
}

/** Ca đang chạy hoặc sắp vào của bảo vệ (luật C5, Q8): mở được vào ca từ 30 phút trước giờ ca tới hết ca */
export function currentShiftFor(ctx: Ctx): CurrentShift {
  requirePerm(ctx, "attendance.self");
  const me = ctx.user.employeeId;
  if (!me) throw new ForbiddenError();
  const { db } = ctx;
  const label = (a: ShiftAssignment) => { const t = db.shiftTemplates.find((x) => x.id === a.shiftTemplateId); return t ? `${t.code} ${t.startTime}–${t.endTime}` : ""; };
  const site = (a: ShiftAssignment | null) => (a ? db.sites.find((s) => s.id === a.siteId)?.name ?? null : null);
  const open = db.attendance.find((r) => r.employeeId === me && r.status === "open");
  if (open) {
    const a = shiftOf(db, open);
    return { assignment: a, record: open, canCheckIn: false, canCheckOut: true, reason: null, siteName: db.sites.find((s) => s.id === open.siteId)?.name ?? null, shiftLabel: a ? label(a) : null };
  }
  const t = ctx.now.getTime();
  const today = toVnDate(ctx.now);
  const done = new Set(db.attendance.filter((r) => r.employeeId === me && r.status !== "rejected" && r.shiftAssignmentId).map((r) => r.shiftAssignmentId));
  const mine = publishedShiftsOf(db, me).filter((a) => !done.has(a.id) && Date.parse(a.plannedEnd) > t).sort((a, b) => a.plannedStart.localeCompare(b.plannedStart));
  const now = mine.find((a) => Date.parse(a.plannedStart) - CHECK_IN_EARLY_MIN * 60_000 <= t);
  if (now) return { assignment: now, record: null, canCheckIn: true, canCheckOut: false, reason: null, siteName: site(now), shiftLabel: label(now) };
  const next = mine.find((a) => toVnDate(new Date(a.plannedStart)) === today);
  if (next) return { assignment: next, record: null, canCheckIn: false, canCheckOut: false, reason: `Chưa tới giờ vào ca. Vào ca được từ ${formatTime(new Date(Date.parse(next.plannedStart) - CHECK_IN_EARLY_MIN * 60_000))}.`, siteName: site(next), shiftLabel: label(next) };
  return { assignment: null, record: null, canCheckIn: false, canCheckOut: false, reason: "Hôm nay bạn không có ca.", siteName: null, shiftLabel: null };
}

function compute(db: Db, r: Pick<AttendanceRecord, "shiftAssignmentId">, checkIn: Date, checkOut: Date) {
  const a = shiftOf(db, r);
  return splitMinutes({ checkIn, checkOut, plannedStart: a ? new Date(a.plannedStart) : null, plannedEnd: a ? new Date(a.plannedEnd) : null, breakMinutes: a?.breakMinutes ?? 0, holidays: holidaySet(db) });
}

/** Giờ vào lấy theo đồng hồ máy chủ, không nhận giờ từ máy bảo vệ */
export function checkIn(ctx: Ctx): ActionResult<AttendanceRecord> {
  const cur = currentShiftFor(ctx);
  if (cur.record) return { ok: false, error: "Bạn đã vào ca." };
  if (!cur.canCheckIn || !cur.assignment) return { ok: false, error: cur.reason ?? "Chưa tới giờ vào ca." };
  const a = cur.assignment;
  assertPeriodOpen(ctx.db, a.shiftDate);
  if (overlapsAttendance(ctx.db, a.employeeId, ctx.now.getTime(), Math.max(ctx.now.getTime() + 60_000, Date.parse(a.plannedEnd)))) {
    return { ok: false, error: "Giờ vào ca trùng với bản chấm công khác của bạn." };
  }
  const late = Math.max(0, Math.floor((ctx.now.getTime() - Date.parse(a.plannedStart)) / 60_000));
  const r: AttendanceRecord = {
    id: nextId("att"), employeeId: a.employeeId, siteId: a.siteId, shiftAssignmentId: a.id, workDate: toVnDate(new Date(a.plannedStart)),
    checkInAt: toIsoVn(ctx.now), checkOutAt: null, method: "app", methodNote: "", recordedBy: ctx.user.id,
    minutes: { regular: 0, night: 0, overtime: 0, holiday: 0 }, lateMinutes: late, earlyLeaveMinutes: 0, status: "open",
    timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null, rejectReason: "", returnNote: "",
  };
  ctx.db.attendance.push(r);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "attendance.check_in", entityType: "attendance", entityId: r.id, summary: `Vào ca ${formatTime(ctx.now)}`, before: null, after: { checkInAt: r.checkInAt } });
  return { ok: true, data: r };
}

export function checkOut(ctx: Ctx): ActionResult<AttendanceRecord> {
  const cur = currentShiftFor(ctx);
  const r = cur.record;
  if (!r) return { ok: false, error: "Bạn chưa vào ca." };
  assertPeriodOpen(ctx.db, r.workDate);
  let split;
  try { split = compute(ctx.db, r, new Date(r.checkInAt), ctx.now); } catch (e) {
    if (e instanceof RangeError) return { ok: false, error: e.message.includes("16") ? "Ca dài quá 16 giờ. Báo chỉ huy chấm hộ giờ ra." : e.message };
    throw e;
  }
  Object.assign(r, { checkOutAt: toIsoVn(ctx.now), minutes: split.minutes, lateMinutes: split.lateMinutes, earlyLeaveMinutes: split.earlyLeaveMinutes, status: "pending" });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "attendance.check_out", entityType: "attendance", entityId: r.id, summary: `Ra ca ${formatTime(ctx.now)}`, before: { status: "open" }, after: { checkOutAt: r.checkOutAt, minutes: r.minutes } });
  return { ok: true, data: r };
}

// ===== Web: chấm hộ, sửa, duyệt =====

const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

function overlapsAttendance(db: Db, employeeId: ID, startMs: number, endMs: number, ignoreId?: ID): boolean {
  return db.attendance.some((r) => {
    if (r.employeeId !== employeeId || r.status === "rejected" || r.id === ignoreId) return false;
    const recIn = Date.parse(r.checkInAt);
    const a = shiftOf(db, r);
    const recOut = r.checkOutAt ? Date.parse(r.checkOutAt) : (a ? Math.max(recIn + 1, Date.parse(a.plannedEnd)) : recIn + 16 * 3_600_000);
    return startMs < recOut && recIn < endMs;
  });
}

function matchesShiftWindow(shift: ShiftAssignment, checkInAt: Date, checkOutAt: Date): boolean {
  const s = Date.parse(shift.plannedStart), e = Date.parse(shift.plannedEnd);
  return checkInAt.getTime() >= s - 4 * 3_600_000 && checkInAt.getTime() <= e
    && checkOutAt.getTime() > s && checkOutAt.getTime() <= e + 8 * 3_600_000;
}

/** Chỉ huy chấm hộ khi bảo vệ không chấm được trên app (luật C7, Ruling 3-4): bắt buộc ghi lý do */
export function recordManual(ctx: Ctx, raw: unknown): ActionResult<AttendanceRecord> {
  requirePerm(ctx, "attendance.record");
  const parsed = attendanceManualSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  const site = assertSiteInScope(ctx, v.siteId);
  const emp = db.employees.find((e) => e.id === v.employeeId);
  if (!emp) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chọn nhân viên" } };
  if (emp.status === "terminated") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Nhân viên đã nghỉ việc" } };
  if (emp.branchId !== site.branchId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Nhân viên không thuộc chi nhánh của mục tiêu" } };
  let shift: ShiftAssignment | null = null;
  if (v.shiftAssignmentId) {
    shift = db.shiftAssignments.find((a) => a.id === v.shiftAssignmentId && a.employeeId === v.employeeId && a.siteId === v.siteId
      && a.status === "planned" && db.rosters.some((r) => r.id === a.rosterId && r.status === "published")) ?? null;
    if (!shift) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftAssignmentId: "Ca không thuộc nhân viên và mục tiêu đã chọn" } };
    if (db.attendance.some((r) => r.shiftAssignmentId === shift!.id && r.status !== "rejected")) return { ok: false, error: "Ca này đã có bản chấm công." };
  }
  const checkInAt = at(v.checkInDate, v.checkInTime), checkOutAt = at(v.checkOutDate, v.checkOutTime);
  if (checkOutAt > ctx.now) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checkOutTime: "Giờ ra chưa tới" } };
  if (shift && !matchesShiftWindow(shift, checkInAt, checkOutAt)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checkInDate: "Giờ chấm công không khớp ngày giờ của ca đã chọn" } };
  }
  const workDate = shift ? toVnDate(new Date(shift.plannedStart)) : v.checkInDate;
  assertPeriodOpen(db, workDate);
  if (overlapsAttendance(db, v.employeeId, checkInAt.getTime(), checkOutAt.getTime())) {
    return { ok: false, error: "Giờ chấm công trùng với bản chấm công khác của nhân viên này." };
  }
  const split = compute(db, { shiftAssignmentId: shift?.id ?? null }, checkInAt, checkOutAt);
  const r: AttendanceRecord = {
    id: nextId("att"), employeeId: v.employeeId, siteId: v.siteId, shiftAssignmentId: shift?.id ?? null, workDate,
    checkInAt: toIsoVn(checkInAt), checkOutAt: toIsoVn(checkOutAt), method: "commander", methodNote: v.reason, recordedBy: ctx.user.id,
    minutes: split.minutes, lateMinutes: split.lateMinutes, earlyLeaveMinutes: split.earlyLeaveMinutes, status: "pending",
    timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null, rejectReason: "", returnNote: "",
  };
  db.attendance.push(r);
  recordAudit(db, { userId: ctx.user.id, action: "attendance.record", entityType: "attendance", entityId: r.id, summary: `Chấm hộ ${emp.fullName} ngày ${formatDate(workDate)}`, before: null, after: { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, reason: v.reason } });
  return { ok: true, data: r };
}

function writable(ctx: Ctx, id: ID): AttendanceRecord {
  const r = ctx.db.attendance.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy bản chấm công.");
  assertSiteInScope(ctx, r.siteId);
  assertPeriodOpen(ctx.db, r.workDate);
  return r;
}

/** Sửa giờ vào/ra (luật C8): chỉ khi chưa duyệt công; phút tính lại, nhật ký giữ giờ cũ */
export function editTimes(ctx: Ctx, id: ID, raw: unknown): ActionResult<AttendanceRecord> {
  requirePerm(ctx, "attendance.record");
  const r = writable(ctx, id);
  if (r.status === "time_approved" || r.status === "pay_approved") return { ok: false, error: "Bản ghi đã duyệt công. Trả lại trước khi sửa." };
  if (r.status === "rejected") return { ok: false, error: "Bản ghi đã bị từ chối. Chấm hộ bản mới nếu cần." };
  const parsed = attendanceEditSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const checkInAt = at(v.checkInDate, v.checkInTime), checkOutAt = at(v.checkOutDate, v.checkOutTime);
  if (checkOutAt > ctx.now) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checkOutTime: "Giờ ra chưa tới" } };
  const shift = shiftOf(ctx.db, r);
  if (shift && !matchesShiftWindow(shift, checkInAt, checkOutAt)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checkInDate: "Giờ chấm công không khớp ngày giờ của ca đã gắn" } };
  }
  const newWorkDate = r.shiftAssignmentId ? r.workDate : v.checkInDate;
  assertPeriodOpen(ctx.db, newWorkDate);
  if (overlapsAttendance(ctx.db, r.employeeId, checkInAt.getTime(), checkOutAt.getTime(), r.id)) {
    return { ok: false, error: "Giờ chấm công trùng với bản chấm công khác của nhân viên này." };
  }
  const split = compute(ctx.db, r, checkInAt, checkOutAt);
  const before = { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, minutes: r.minutes };
  Object.assign(r, { workDate: newWorkDate, checkInAt: toIsoVn(checkInAt), checkOutAt: toIsoVn(checkOutAt), minutes: split.minutes, lateMinutes: split.lateMinutes, earlyLeaveMinutes: split.earlyLeaveMinutes, status: "pending", methodNote: r.methodNote || v.reason });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "attendance.edit", entityType: "attendance", entityId: r.id, summary: `Sửa giờ: ${v.reason}`, before, after: { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, minutes: r.minutes } });
  return { ok: true, data: r };
}

type AttPerm = "attendance.approve_time" | "attendance.approve_pay";
type Step = { perm: AttPerm | readonly AttPerm[]; check: (r: AttendanceRecord) => string | null; apply: (r: AttendanceRecord) => void; action: string; summary: string };

/** Chạy một bước trên cả lô: một bản lỗi thì cả lô không đổi (luật C9) */
function batch(ctx: Ctx, ids: ID[], step: Step): ActionResult<{ count: number }> {
  const perms = Array.isArray(step.perm) ? step.perm : [step.perm];
  if (!perms.some((p) => can(ctx.user, p))) throw new ForbiddenError();
  if (ids.length === 0) return { ok: false, error: "Chọn ít nhất một bản chấm công." };
  const list = [...new Set(ids)].map((id) => writable(ctx, id));
  const problems = list.flatMap((r) => { const p = step.check(r); return p ? [`${toRow(ctx.db, r, ctx.now, ctx.user.scope).employeeCode} ngày ${formatDate(r.workDate)}: ${p}`] : []; });
  if (problems.length > 0) return { ok: false, error: `Không bản nào được cập nhật. ${problems.join(" ")}` };
  for (const r of list) {
    const before = { status: r.status };
    step.apply(r);
    recordAudit(ctx.db, { userId: ctx.user.id, action: step.action, entityType: "attendance", entityId: r.id, summary: step.summary, before, after: { status: r.status } });
  }
  return { ok: true, data: { count: list.length } };
}

export function approveTime(ctx: Ctx, ids: ID[]): ActionResult<{ count: number }> {
  const nowIso = toIsoVn(ctx.now);
  return batch(ctx, ids, {
    perm: "attendance.approve_time", action: "attendance.approve_time", summary: "Duyệt công",
    check: (r) => (r.employeeId === ctx.user.employeeId ? "Không tự duyệt công của mình." : r.status === "open" ? "Chưa ra ca." : r.status !== "pending" ? "Không ở bước chờ duyệt công." : null),
    apply: (r) => Object.assign(r, { status: "time_approved", timeApprovedBy: ctx.user.id, timeApprovedAt: nowIso, returnNote: "" }),
  });
}

export function approvePay(ctx: Ctx, ids: ID[]): ActionResult<{ count: number }> {
  const nowIso = toIsoVn(ctx.now);
  return batch(ctx, ids, {
    perm: "attendance.approve_pay", action: "attendance.approve_pay", summary: "Duyệt lương",
    check: (r) => (r.employeeId === ctx.user.employeeId ? "Không tự duyệt lương của mình." : r.status === "pending" || r.status === "open" ? "Cần duyệt công trước." : r.status !== "time_approved" ? "Không ở bước chờ duyệt lương." : null),
    apply: (r) => Object.assign(r, { status: "pay_approved", payApprovedBy: ctx.user.id, payApprovedAt: nowIso }),
  });
}

export function rejectRecords(ctx: Ctx, ids: ID[], raw: unknown): ActionResult<{ count: number }> {
  if (!can(ctx.user, "attendance.approve_time") && !can(ctx.user, "attendance.approve_pay")) throw new ForbiddenError();
  const parsed = attendanceRejectSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  return batch(ctx, ids, {
    perm: ["attendance.approve_time", "attendance.approve_pay"], action: "attendance.reject", summary: `Từ chối: ${parsed.data.reason}`,
    check: (r) => {
      if (r.employeeId === ctx.user.employeeId) return "Không tự từ chối bản chấm công của mình.";
      if (r.status === "open" || r.status === "pending") return can(ctx.user, "attendance.approve_time") ? null : "Chỉ người duyệt công mới từ chối được bản chưa duyệt công.";
      if (r.status === "time_approved") return can(ctx.user, "attendance.approve_pay") ? null : "Chỉ kế toán hoặc quản trị mới từ chối được bản đã duyệt công.";
      return "Chỉ từ chối bản đang mở hoặc chờ duyệt.";
    },
    apply: (r) => Object.assign(r, { status: "rejected", rejectReason: parsed.data.reason }),
  });
}

/** Kế toán trả bản đã duyệt công về bước chờ duyệt công, kèm ghi chú */
export function returnToTime(ctx: Ctx, ids: ID[], raw: unknown): ActionResult<{ count: number }> {
  const parsed = attendanceRejectSchema.safeParse(raw);
  if (!parsed.success) { requirePerm(ctx, "attendance.approve_pay"); return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) }; }
  return batch(ctx, ids, {
    perm: "attendance.approve_pay", action: "attendance.return", summary: `Trả lại: ${parsed.data.reason}`,
    check: (r) => (r.employeeId === ctx.user.employeeId ? "Không tự trả lại bản chấm công của mình." : r.status === "time_approved" || r.status === "pay_approved" ? null : "Chỉ trả lại bản đã duyệt công."),
    apply: (r) => Object.assign(r, { status: "pending", returnNote: parsed.data.reason, timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null }),
  });
}

// ===== Cho lương (Task 4) =====
export function listPayableRecords(db: Pick<Db, "attendance">, period: Pick<PayrollPeriod, "startDate" | "endDate">): AttendanceRecord[] {
  return db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate);
}
export function pendingInPeriod(db: Pick<Db, "attendance">, period: Pick<PayrollPeriod, "startDate" | "endDate">): AttendanceRecord[] {
  return db.attendance.filter((r) => (r.status === "open" || r.status === "pending" || r.status === "time_approved") && r.workDate >= period.startDate && r.workDate <= period.endDate);
}

/** Ca và chấm công gần nhất của một nhân viên (hồ sơ nhân viên) */
export function recentShiftsOf(ctx: Ctx, employeeId: ID): { shifts: { id: ID; date: ISODate; siteName: string; label: string; status: ShiftAssignment["status"] }[]; records: AttendanceRow[] } {
  requirePerm(ctx, "attendance.read");
  assertEmployeeInScope(ctx, employeeId);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const shifts = db.shiftAssignments
    .filter((a) => a.employeeId === employeeId && a.shiftDate <= today && db.rosters.some((r) => r.id === a.rosterId && r.status === "published"))
    .sort((a, b) => b.plannedStart.localeCompare(a.plannedStart)).slice(0, 7)
    .map((a) => { const t = db.shiftTemplates.find((x) => x.id === a.shiftTemplateId); return { id: a.id, date: a.shiftDate, siteName: db.sites.find((s) => s.id === a.siteId)?.name ?? "", label: t ? `${t.code} ${t.startTime}–${t.endTime}` : "", status: a.status }; });
  return { shifts, records: listAttendance(ctx, { employeeId }).slice(0, 7) };
}
