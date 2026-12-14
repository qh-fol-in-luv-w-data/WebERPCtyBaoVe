import { decisionSchema, LEAVE_TYPE_LABEL, leaveRequestSchema, swapRequestSchema } from "@/lib/domain/dot3-schemas";
import { can, inScope } from "@/lib/domain/permissions";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate, ISODateTime, LeaveRequest, RequestStatus, ShiftAssignment, ShiftSwapRequest, SwapStatus } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { toPlanned } from "@/lib/mock/roster-check";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, assertSiteInScope, requirePerm } from "./guards";
import { assertPeriodOpen } from "./payroll-guard";
import { blockingIssuesForTrial, hasLiveAttendance } from "./rosters";
import { employeeTarget, siteTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

/** Nhường ca phải gửi trước giờ vào ca ít nhất chừng này giờ (luật P5) */
export const SWAP_MIN_LEAD_H = 12;

export interface LeaveRow {
  id: ID; employeeId: ID; employeeName: string; employeeCode: string; siteNames: string; leaveType: LeaveRequest["leaveType"]; leaveTypeLabel: string;
  startDate: ISODate; endDate: ISODate; reason: string; status: RequestStatus; createdAt: ISODateTime; decidedByName: string | null; decisionNote: string;
  affectedShifts: number; canDecide: boolean; canCancel: boolean;
}
export interface SwapRow {
  id: ID; requesterId: ID; requesterName: string; toEmployeeId: ID; toEmployeeName: string; siteName: string; shiftDate: ISODate; shiftLabel: string;
  reason: string; status: SwapStatus; createdAt: ISODateTime; decisionNote: string; canDecide: boolean; canRespond: boolean;
}

const empName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "";
const userName = (db: Db, id: ID | null) => db.users.find((u) => u.id === id)?.displayName ?? null;
const isPublished = (db: Db, a: ShiftAssignment) => db.rosters.find((r) => r.id === a.rosterId)?.status === "published";

function selfEmployee(ctx: Ctx): ID {
  requirePerm(ctx, "shift.self");
  if (!ctx.user.employeeId) throw new ForbiddenError();
  return ctx.user.employeeId;
}

/** Người duyệt xem đơn trong phạm vi; người chỉ có quyền tự phục vụ xem đơn của mình */
function visibleEmployee(ctx: Ctx): (employeeId: ID) => boolean {
  if (can(ctx.user, "shift.read")) return (id) => inScope(ctx.scope, employeeTarget(ctx.db, id));
  const me = selfEmployee(ctx);
  return (id) => id === me;
}

function shiftsInLeave(db: Db, l: Pick<LeaveRequest, "employeeId" | "startDate" | "endDate">, now?: Date): ShiftAssignment[] {
  return db.shiftAssignments.filter((a) => a.employeeId === l.employeeId && a.status === "planned" && a.shiftDate >= l.startDate && a.shiftDate <= l.endDate
    && isPublished(db, a) && (!now || new Date(a.plannedEnd) > now));
}

export function listLeaveRequests(ctx: Ctx, filter: { status?: RequestStatus | "all"; employeeId?: ID } = {}): LeaveRow[] {
  const visible = visibleEmployee(ctx);
  const { db } = ctx;
  const approver = can(ctx.user, "shift.approve");
  return db.leaveRequests
    .filter((l) => visible(l.employeeId) && (!filter.status || filter.status === "all" || l.status === filter.status) && (!filter.employeeId || l.employeeId === filter.employeeId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((l) => {
      const e = db.employees.find((x) => x.id === l.employeeId);
      const upcoming = shiftsInLeave(db, l, ctx.now);
      return {
        id: l.id, employeeId: l.employeeId, employeeName: e?.fullName ?? "", employeeCode: e?.code ?? "",
        siteNames: db.assignments.filter((a) => a.employeeId === l.employeeId && a.endDate === null).map((a) => db.sites.find((s) => s.id === a.siteId)?.name ?? "").join(", "),
        leaveType: l.leaveType, leaveTypeLabel: LEAVE_TYPE_LABEL[l.leaveType], startDate: l.startDate, endDate: l.endDate, reason: l.reason, status: l.status, createdAt: l.createdAt,
        decidedByName: userName(db, l.decidedBy), decisionNote: l.decisionNote, affectedShifts: upcoming.filter((a) => !hasLiveAttendance(db, a.id)).length,
        canDecide: approver && l.status === "pending" && l.employeeId !== ctx.user.employeeId && inScope(ctx.user.scope, employeeTarget(db, l.employeeId)),
        canCancel: l.status === "pending" && l.employeeId === ctx.user.employeeId,
      };
    });
}

export function listSwapRequests(ctx: Ctx, filter: { status?: SwapStatus | "all" } = {}): SwapRow[] {
  const visible = visibleEmployee(ctx);
  const { db } = ctx;
  const approver = can(ctx.user, "shift.approve");
  return db.swapRequests
    .filter((s) => (visible(s.requesterId) || visible(s.toEmployeeId)) && (!filter.status || filter.status === "all" || s.status === filter.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => {
      const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
      const t = db.shiftTemplates.find((x) => x.id === a.shiftTemplateId);
      return {
        id: s.id, requesterId: s.requesterId, requesterName: empName(db, s.requesterId), toEmployeeId: s.toEmployeeId, toEmployeeName: empName(db, s.toEmployeeId),
        siteName: db.sites.find((x) => x.id === a.siteId)?.name ?? "", shiftDate: a.shiftDate, shiftLabel: t ? `${t.code} ${t.startTime}–${t.endTime}` : "",
        reason: s.reason, status: s.status, createdAt: s.createdAt, decisionNote: s.decisionNote,
        canDecide: approver && s.status === "accepted" && s.requesterId !== ctx.user.employeeId && s.toEmployeeId !== ctx.user.employeeId && inScope(ctx.user.scope, siteTarget(db, a.siteId)),
        canRespond: s.status === "pending" && s.toEmployeeId === ctx.user.employeeId,
      };
    });
}

export function requestLeave(ctx: Ctx, raw: unknown): ActionResult<LeaveRequest> {
  const me = selfEmployee(ctx);
  const parsed = leaveRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (v.startDate < toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { startDate: "Không xin nghỉ cho ngày đã qua" } };
  const clash = db.leaveRequests.find((l) => l.employeeId === me && (l.status === "pending" || l.status === "approved") && l.startDate <= v.endDate && v.startDate <= l.endDate);
  if (clash) return { ok: false, error: `Bạn đã có đơn nghỉ từ ${clash.startDate} đến ${clash.endDate}.` };
  const l: LeaveRequest = { id: nextId("lr"), employeeId: me, ...v, status: "pending", createdAt: toIsoVn(ctx.now), decidedBy: null, decidedAt: null, decisionNote: "" };
  db.leaveRequests.push(l);
  recordAudit(db, { userId: ctx.user.id, action: "leave.request", entityType: "leave_request", entityId: l.id, summary: `Xin nghỉ ${v.startDate} đến ${v.endDate}`, before: null, after: v });
  return { ok: true, data: l };
}

function ownLeave(ctx: Ctx, id: ID): LeaveRequest {
  const me = selfEmployee(ctx);
  const l = ctx.db.leaveRequests.find((x) => x.id === id && x.employeeId === me);
  if (!l) throw new NotFoundError("Không tìm thấy đơn nghỉ.");
  return l;
}

export function cancelLeave(ctx: Ctx, id: ID): ActionResult {
  const l = ownLeave(ctx, id);
  if (l.status !== "pending") return { ok: false, error: "Chỉ hủy được đơn đang chờ duyệt." };
  l.status = "cancelled";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "leave.cancel", entityType: "leave_request", entityId: id, summary: "Hủy đơn nghỉ", before: { status: "pending" }, after: { status: "cancelled" } });
  return { ok: true, data: undefined };
}

/** Duyệt đơn nghỉ: mọi ca đã công bố (chưa chấm công) trong khoảng nghỉ thành vắng, chờ chọn người thay (luật P6, I1) */
export function decideLeave(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ absent: number; kept?: number }> {
  requirePerm(ctx, "shift.approve");
  const { db } = ctx;
  const l = db.leaveRequests.find((x) => x.id === id);
  if (!l) throw new NotFoundError("Không tìm thấy đơn nghỉ.");
  assertEmployeeInScope(ctx, l.employeeId);
  if (l.employeeId === ctx.user.employeeId) return { ok: false, error: "Không tự duyệt đơn của mình." };
  if (l.status !== "pending") return { ok: false, error: "Đơn đã được xử lý." };
  const parsed = decisionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { decision, note } = parsed.data;
  const nowIso = toIsoVn(ctx.now);
  let absent = 0, kept = 0;
  if (decision === "approve") {
    for (const a of shiftsInLeave(db, l, ctx.now)) {
      if (hasLiveAttendance(db, a.id)) { kept++; continue; }
      Object.assign(a, { status: "absent", absentAt: nowIso, note: `Nghỉ có đơn: ${LEAVE_TYPE_LABEL[l.leaveType]}` });
      for (const s of db.swapRequests) {
        if (s.fromAssignmentId === a.id && (s.status === "pending" || s.status === "accepted")) {
          Object.assign(s, { status: "cancelled", decisionNote: "Ca đã đánh vắng theo đơn nghỉ." });
        }
      }
      absent++;
    }
  }
  Object.assign(l, { status: decision === "approve" ? "approved" : "rejected", decidedBy: ctx.user.id, decidedAt: nowIso, decisionNote: note });
  recordAudit(db, { userId: ctx.user.id, action: decision === "approve" ? "leave.approve" : "leave.reject", entityType: "leave_request", entityId: id,
    summary: decision === "approve" ? `Duyệt đơn nghỉ của ${empName(db, l.employeeId)}; ${absent} ca chờ người thay${kept ? `, ${kept} ca đã chấm công giữ nguyên` : ""}` : `Từ chối đơn nghỉ của ${empName(db, l.employeeId)}`,
    before: { status: "pending" }, after: { status: l.status, note, absent, kept } });
  return { ok: true, data: kept > 0 ? { absent, kept } : { absent } };
}

export function requestSwap(ctx: Ctx, raw: unknown): ActionResult<ShiftSwapRequest> {
  const me = selfEmployee(ctx);
  const parsed = swapRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  const a = db.shiftAssignments.find((x) => x.id === v.fromAssignmentId && x.employeeId === me);
  if (!a || !isPublished(db, a) || a.status !== "planned") throw new NotFoundError("Không tìm thấy ca.");
  if (new Date(a.plannedStart).getTime() - ctx.now.getTime() < SWAP_MIN_LEAD_H * 3_600_000) return { ok: false, error: `Chỉ nhường ca trước giờ vào ca ít nhất ${SWAP_MIN_LEAD_H} giờ. Báo chỉ huy để đánh vắng.` };
  const to = db.employees.find((e) => e.id === v.toEmployeeId);
  if (!to || to.id === me || to.status !== "active" || !db.assignments.some((x) => x.employeeId === to.id && x.siteId === a.siteId && x.endDate === null)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { toEmployeeId: "Chỉ nhường cho đồng nghiệp cùng mục tiêu" } };
  }
  if (db.swapRequests.some((s) => s.fromAssignmentId === a.id && (s.status === "pending" || s.status === "accepted"))) return { ok: false, error: "Ca này đã có đơn nhường đang chờ." };
  const s: ShiftSwapRequest = { id: nextId("sw"), fromAssignmentId: a.id, requesterId: me, toEmployeeId: to.id, reason: v.reason, status: "pending", createdAt: toIsoVn(ctx.now), acceptedAt: null, decidedBy: null, decidedAt: null, decisionNote: "" };
  db.swapRequests.push(s);
  recordAudit(db, { userId: ctx.user.id, action: "swap.request", entityType: "swap_request", entityId: s.id, summary: `Nhường ca ${a.shiftDate} cho ${to.fullName}`, before: null, after: v });
  return { ok: true, data: s };
}

/** Người nhận đồng ý hoặc từ chối nhận ca */
export function respondSwap(ctx: Ctx, id: ID, accept: boolean): ActionResult<ShiftSwapRequest> {
  const me = selfEmployee(ctx);
  const s = ctx.db.swapRequests.find((x) => x.id === id && x.toEmployeeId === me);
  if (!s) throw new NotFoundError("Không tìm thấy đơn nhường ca.");
  if (s.status !== "pending") return { ok: false, error: "Đơn đã được xử lý." };
  if (accept) {
    const a = ctx.db.shiftAssignments.find((x) => x.id === s.fromAssignmentId);
    if (!a || a.status !== "planned" || new Date(a.plannedStart) <= ctx.now || hasLiveAttendance(ctx.db, a.id)) {
      return { ok: false, error: "Ca đã bắt đầu, đánh vắng hoặc có chấm công; không nhận được." };
    }
  }
  Object.assign(s, accept ? { status: "accepted", acceptedAt: toIsoVn(ctx.now) } : { status: "rejected", decisionNote: "Người nhận không nhận ca." });
  recordAudit(ctx.db, { userId: ctx.user.id, action: accept ? "swap.accept" : "swap.decline", entityType: "swap_request", entityId: id, summary: accept ? "Đồng ý nhận ca" : "Không nhận ca", before: { status: "pending" }, after: { status: s.status } });
  return { ok: true, data: s };
}

/** Chỉ huy/quản lý duyệt đổi ca: kiểm lại lịch như khi người nhận có thêm ca này (luật P5, I1, I4, M3) */
export function decideSwap(ctx: Ctx, id: ID, raw: unknown): ActionResult<ShiftSwapRequest> {
  requirePerm(ctx, "shift.approve");
  const { db } = ctx;
  const s = db.swapRequests.find((x) => x.id === id);
  if (!s) throw new NotFoundError("Không tìm thấy đơn nhường ca.");
  const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
  assertSiteInScope(ctx, a.siteId);
  if (ctx.user.employeeId && (s.requesterId === ctx.user.employeeId || s.toEmployeeId === ctx.user.employeeId)) return { ok: false, error: "Không tự duyệt đơn nhường ca của mình." };
  if (s.status === "pending") return { ok: false, error: "Người nhận chưa đồng ý nhận ca." };
  if (s.status !== "accepted") return { ok: false, error: "Đơn đã được xử lý." };
  const parsed = decisionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { decision, note } = parsed.data;
  if (decision === "approve") {
    assertPeriodOpen(db, a.shiftDate);
    if (a.status !== "planned") return { ok: false, error: "Ca đã đánh vắng hoặc đã có người thay." };
    if (new Date(a.plannedStart) <= ctx.now) return { ok: false, error: "Ca đã bắt đầu, không đổi người được." };
    if (hasLiveAttendance(db, a.id)) return { ok: false, error: "Ca đã có bản chấm công, không đổi người được." };
    const to = db.employees.find((e) => e.id === s.toEmployeeId);
    if (!to || to.status !== "active") return { ok: false, error: "Người nhận ca không còn làm việc." };
    const trial = { ...toPlanned(a), id: "thu-doi", employeeId: s.toEmployeeId };
    const blocking = blockingIssuesForTrial(db, trial, [a.id]);
    if (blocking.length > 0) return { ok: false, error: blocking.map((i) => i.message).join(" ") };
    Object.assign(a, { employeeId: s.toEmployeeId, source: "swap", note: `Nhận ca từ ${empName(db, s.requesterId)}` });
  }
  Object.assign(s, { status: decision === "approve" ? "approved" : "rejected", decidedBy: ctx.user.id, decidedAt: toIsoVn(ctx.now), decisionNote: note });
  recordAudit(db, { userId: ctx.user.id, action: decision === "approve" ? "swap.approve" : "swap.reject", entityType: "swap_request", entityId: id, summary: `${decision === "approve" ? "Duyệt" : "Từ chối"} nhường ca ${a.shiftDate}: ${empName(db, s.requesterId)} → ${empName(db, s.toEmployeeId)}`, before: { status: "accepted" }, after: { status: s.status, note } });
  return { ok: true, data: s };
}

/** Ca của tôi trong tuần, chỉ lịch đã công bố (app bảo vệ) */
export function myShifts(ctx: Ctx, weekStart: ISODate): ShiftAssignment[] {
  const me = selfEmployee(ctx);
  const { db } = ctx;
  return db.shiftAssignments
    .filter((a) => a.employeeId === me && a.shiftDate >= weekStart && a.shiftDate <= addDays(weekStart, 6) && isPublished(db, a))
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart));
}
