import { can, inScope } from "@/lib/domain/permissions";
import { staffingSchema, shiftAssignmentSchema } from "@/lib/domain/dot3-schemas";
import { canPublish, rankReplacements, replacementOverdue, rosterIssues, type PlannedShift, type ReplacementCandidate, type RosterIssue } from "@/lib/domain/shift";
import { addDays, isRealDate, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { ID, ISODate, Roster, RosterStatus, ShiftAssignment, ShiftTemplate } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { plannedTimes, rosterCheckInput, toPlanned } from "@/lib/mock/roster-check";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { siteTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface RosterWeekRow {
  siteId: ID; siteName: string; branchName: string; rosterId: ID | null; status: RosterStatus | "none";
  shifts: number; errors: number; warnings: number; openAbsences: number;
}
export interface AssignmentView extends ShiftAssignment {
  employeeName: string; employeeCode: string; templateCode: string; templateName: string; timeLabel: string; overdue: boolean; replacedByName: string | null;
}
export interface RosterGap { date: ISODate; templateId: ID; templateCode: string; missing: number }
export interface RosterWeekDetail {
  siteId: ID; siteName: string; weekStart: ISODate; days: ISODate[]; today: ISODate;
  roster: Roster | null; status: RosterStatus | "none"; editable: boolean;
  rows: { employeeId: ID; name: string; code: string; member: boolean; shifts: AssignmentView[] }[];
  assignments: AssignmentView[]; issues: RosterIssue[]; gaps: RosterGap[];
  staffing: { id: ID; templateCode: string; templateName: string; daysOfWeek: number[]; headcount: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }[];
  templates: Pick<ShiftTemplate, "id" | "code" | "name" | "startTime" | "endTime">[];
  people: { id: ID; name: string; code: string }[];
  previousWeekShifts: number;
  can: { manage: boolean; approve: boolean };
}

const MSG_PUBLISHED = "Lịch đã công bố. Đánh vắng và chọn người thay.";

/** Lỗi và cảnh báo của lịch một mục tiêu, một tuần (dùng chung cho đổi ca) */
export function checkFor(db: Db, siteId: ID, weekStart: ISODate, extra?: { add?: PlannedShift[]; removeIds?: ID[] }): RosterIssue[] {
  return rosterIssues(rosterCheckInput(db, siteId, weekStart, extra));
}

const rosterOf = (db: Db, siteId: ID, weekStart: ISODate) => db.rosters.find((r) => r.siteId === siteId && r.weekStart === weekStart) ?? null;
const templateOf = (db: Db, id: ID) => db.shiftTemplates.find((t) => t.id === id);
const empName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "";

function assertWeekStart(weekStart: string): asserts weekStart is ISODate {
  if (!isRealDate(weekStart) || weekStartOf(weekStart) !== weekStart) throw new NotFoundError("Không tìm thấy tuần.");
}

function requireAny(ctx: Ctx, ...perms: Parameters<typeof can>[1][]): void {
  if (!perms.some((p) => can(ctx.user, p))) throw new ForbiddenError();
}

function view(db: Db, a: ShiftAssignment, now: Date): AssignmentView {
  const t = templateOf(db, a.shiftTemplateId);
  const e = db.employees.find((x) => x.id === a.employeeId);
  const replacement = a.status === "replaced" ? db.shiftAssignments.find((x) => x.replacesAssignmentId === a.id) : undefined;
  return {
    ...a, employeeName: e?.fullName ?? a.employeeId, employeeCode: e?.code ?? "", templateCode: t?.code ?? "", templateName: t?.name ?? "",
    timeLabel: t ? `${t.startTime}–${t.endTime}` : "", replacedByName: replacement ? empName(db, replacement.employeeId) : null,
    overdue: a.absentAt !== null && a.status !== "replaced" ? replacementOverdue(new Date(a.absentAt), a.replacedAt ? new Date(a.replacedAt) : null, now) : false,
  };
}

export function listRosterWeeks(ctx: Ctx, weekStart: ISODate): RosterWeekRow[] {
  requirePerm(ctx, "shift.read");
  assertWeekStart(weekStart);
  const { db } = ctx;
  return sitesInScope(db, ctx.scope).filter((s) => s.status === "active").map((s) => {
    const r = rosterOf(db, s.id, weekStart);
    const list = r ? db.shiftAssignments.filter((a) => a.rosterId === r.id) : [];
    const issues = r ? checkFor(db, s.id, weekStart) : [];
    return {
      siteId: s.id, siteName: s.name, branchName: db.branches.find((b) => b.id === s.branchId)?.name ?? "", rosterId: r?.id ?? null, status: r?.status ?? "none",
      shifts: list.filter((a) => a.status !== "replaced").length, errors: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length, openAbsences: list.filter((a) => a.status === "absent").length,
    };
  });
}

export function getRosterWeek(ctx: Ctx, siteId: ID, weekStart: string): RosterWeekDetail {
  requirePerm(ctx, "shift.read");
  assertWeekStart(weekStart);
  const site = assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const roster = rosterOf(db, siteId, weekStart);
  const today = toVnDate(ctx.now);
  const days = Array.from({ length: 7 }, (_, d) => addDays(weekStart, d));
  const assignments = (roster ? db.shiftAssignments.filter((a) => a.rosterId === roster.id) : [])
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart)).map((a) => view(db, a, ctx.now));
  const issues = checkFor(db, siteId, weekStart);
  const members = new Set(db.assignments.filter((a) => a.siteId === siteId && a.startDate <= days[6]! && (a.endDate === null || a.endDate >= weekStart)).map((a) => a.employeeId));
  const rowIds = [...new Set([...members, ...assignments.map((a) => a.employeeId)])];
  const rows = rowIds.map((id) => {
    const e = db.employees.find((x) => x.id === id)!;
    return { employeeId: id, name: e.fullName, code: e.code, member: members.has(id), shifts: assignments.filter((a) => a.employeeId === id) };
  }).sort((a, b) => Number(b.member) - Number(a.member) || a.code.localeCompare(b.code));
  const reqs = db.staffing.filter((r) => r.siteId === siteId && r.effectiveFrom <= days[6]! && (r.effectiveTo === null || r.effectiveTo >= weekStart));
  const gaps: RosterGap[] = [];
  for (const date of days) {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const r of reqs) {
      if (!r.daysOfWeek.includes(dow) || r.effectiveFrom > date || (r.effectiveTo !== null && r.effectiveTo < date)) continue;
      const have = assignments.filter((a) => a.shiftDate === date && a.shiftTemplateId === r.shiftTemplateId && a.status === "planned").length;
      if (have < r.headcount) gaps.push({ date, templateId: r.shiftTemplateId, templateCode: templateOf(db, r.shiftTemplateId)?.code ?? "", missing: r.headcount - have });
    }
  }
  const prev = rosterOf(db, siteId, addDays(weekStart, -7));
  const manage = can(ctx.user, "shift.manage");
  return {
    siteId, siteName: site.name, weekStart, days, today, roster, status: roster?.status ?? "none",
    editable: manage && roster?.status !== "published" && days[6]! >= today,
    rows, assignments, issues, gaps,
    staffing: reqs.map((r) => ({ id: r.id, templateCode: templateOf(db, r.shiftTemplateId)?.code ?? "", templateName: templateOf(db, r.shiftTemplateId)?.name ?? "", daysOfWeek: r.daysOfWeek, headcount: r.headcount, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo })),
    templates: db.shiftTemplates.filter((t) => t.active).map(({ id, code, name, startTime, endTime }) => ({ id, code, name, startTime, endTime })),
    people: rows.filter((r) => r.member).map((r) => ({ id: r.employeeId, name: r.name, code: r.code })),
    previousWeekShifts: prev ? db.shiftAssignments.filter((a) => a.rosterId === prev.id && a.status !== "replaced").length : 0,
    can: { manage, approve: can(ctx.user, "shift.approve") },
  };
}

/** Lịch nháp của tuần (tạo nếu chưa có). Tuần đã qua hoặc lịch đã công bố thì không sửa được. */
export function ensureDraftRoster(ctx: Ctx, siteId: ID, weekStart: ISODate): Roster {
  requirePerm(ctx, "shift.manage");
  assertWeekStart(weekStart);
  assertSiteInScope(ctx, siteId);
  const existing = rosterOf(ctx.db, siteId, weekStart);
  if (existing) return existing;
  const r: Roster = { id: nextId("ro"), siteId, weekStart, status: "draft", createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now), publishedBy: null, publishedAt: null };
  ctx.db.rosters.push(r);
  return r;
}

function editableRoster(ctx: Ctx, siteId: ID, weekStart: ISODate): ActionResult<Roster> {
  if (addDays(weekStart, 6) < toVnDate(ctx.now)) return { ok: false, error: "Tuần này đã qua, không sửa lịch được." };
  const r = ensureDraftRoster(ctx, siteId, weekStart);
  if (r.status === "published") return { ok: false, error: MSG_PUBLISHED };
  return { ok: true, data: r };
}

function newAssignment(db: Db, r: Roster, p: { employeeId: ID; shiftTemplateId: ID; shiftDate: ISODate; note: string; source: ShiftAssignment["source"]; replacesAssignmentId?: ID | null }): ShiftAssignment {
  const t = plannedTimes(db, p.shiftTemplateId, p.shiftDate);
  return {
    id: nextId("sa"), rosterId: r.id, siteId: r.siteId, employeeId: p.employeeId, shiftTemplateId: p.shiftTemplateId, shiftDate: p.shiftDate,
    plannedStart: toIsoVn(t.start), plannedEnd: toIsoVn(t.end), breakMinutes: t.breakMinutes,
    source: p.source, status: "planned", replacesAssignmentId: p.replacesAssignmentId ?? null, absentAt: null, replacedAt: null, note: p.note,
  };
}

export function saveAssignment(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<ShiftAssignment> {
  requirePerm(ctx, "shift.manage");
  assertSiteInScope(ctx, siteId);
  const parsed = shiftAssignmentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (v.shiftDate < toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftDate: "Không xếp ca vào ngày đã qua" } };
  const t = templateOf(db, v.shiftTemplateId);
  if (!t?.active) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftTemplateId: "Ca mẫu không còn dùng" } };
  const e = db.employees.find((x) => x.id === v.employeeId);
  if (!e || e.status === "terminated") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Nhân viên không còn làm việc" } };
  const roster = editableRoster(ctx, siteId, weekStartOf(v.shiftDate));
  if (!roster.ok) return roster;
  if (db.shiftAssignments.some((a) => a.rosterId === roster.data.id && a.employeeId === v.employeeId && a.shiftDate === v.shiftDate && a.shiftTemplateId === v.shiftTemplateId)) {
    return { ok: false, error: `${e.fullName} đã có ca ${t.code} ngày này.` };
  }
  const a = newAssignment(db, roster.data, { ...v, source: "manual" });
  db.shiftAssignments.push(a);
  recordAudit(db, { userId: ctx.user.id, action: "shift.assign", entityType: "roster", entityId: roster.data.id, summary: `Xếp ${e.fullName} ca ${t.code} ngày ${v.shiftDate}`, before: null, after: { assignmentId: a.id, employeeId: a.employeeId, shiftDate: a.shiftDate, template: t.code } });
  return { ok: true, data: a };
}

export function removeAssignment(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "shift.manage");
  const { db } = ctx;
  const a = db.shiftAssignments.find((x) => x.id === id);
  if (!a) throw new NotFoundError("Không tìm thấy ca.");
  assertSiteInScope(ctx, a.siteId);
  const r = db.rosters.find((x) => x.id === a.rosterId)!;
  if (r.status === "published") return { ok: false, error: MSG_PUBLISHED };
  db.shiftAssignments.splice(db.shiftAssignments.indexOf(a), 1);
  recordAudit(db, { userId: ctx.user.id, action: "shift.unassign", entityType: "roster", entityId: r.id, summary: `Bỏ ca của ${empName(db, a.employeeId)} ngày ${a.shiftDate}`, before: { assignmentId: a.id, employeeId: a.employeeId, shiftDate: a.shiftDate }, after: null });
  return { ok: true, data: undefined };
}

/** Sao chép ca tuần trước sang tuần trống (luật P4). Người đã nghỉ việc bị bỏ qua. */
export function copyPreviousWeek(ctx: Ctx, siteId: ID, weekStart: ISODate): ActionResult<{ copied: number; skipped: number }> {
  requirePerm(ctx, "shift.manage");
  assertWeekStart(weekStart);
  assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const target = rosterOf(db, siteId, weekStart);
  if (target && db.shiftAssignments.some((a) => a.rosterId === target.id)) return { ok: false, error: "Tuần này đã có ca. Chỉ sao chép vào tuần trống." };
  const prev = rosterOf(db, siteId, addDays(weekStart, -7));
  const source = prev ? db.shiftAssignments.filter((a) => a.rosterId === prev.id && a.status !== "replaced") : [];
  if (source.length === 0) return { ok: false, error: "Tuần trước chưa có ca nào để sao chép." };
  const roster = editableRoster(ctx, siteId, weekStart);
  if (!roster.ok) return roster;
  let copied = 0, skipped = 0;
  for (const a of source) {
    const e = db.employees.find((x) => x.id === a.employeeId);
    const t = templateOf(db, a.shiftTemplateId);
    if (!e || e.status === "terminated" || !t?.active) { skipped++; continue; }
    db.shiftAssignments.push(newAssignment(db, roster.data, { employeeId: a.employeeId, shiftTemplateId: a.shiftTemplateId, shiftDate: addDays(a.shiftDate, 7), note: "", source: "copied" }));
    copied++;
  }
  recordAudit(db, { userId: ctx.user.id, action: "roster.copy", entityType: "roster", entityId: roster.data.id, summary: `Sao chép ${copied} ca từ tuần trước`, before: null, after: { copied, skipped } });
  return { ok: true, data: { copied, skipped } };
}

export function publishRoster(ctx: Ctx, rosterId: ID, opts: { acceptWarnings: boolean }): ActionResult<Roster> {
  requirePerm(ctx, "shift.manage");
  const { db } = ctx;
  const r = db.rosters.find((x) => x.id === rosterId);
  if (!r) throw new NotFoundError("Không tìm thấy lịch.");
  assertSiteInScope(ctx, r.siteId);
  if (r.status === "published") return { ok: false, error: "Lịch đã công bố trước đó." };
  if (!db.shiftAssignments.some((a) => a.rosterId === r.id)) return { ok: false, error: "Lịch chưa có ca nào." };
  const issues = checkFor(db, r.siteId, r.weekStart);
  const errors = issues.filter((i) => i.severity === "error"), warnings = issues.filter((i) => i.severity === "warning");
  if (!canPublish(issues)) return { ok: false, error: `Còn ${errors.length} lỗi phải sửa trước khi công bố.` };
  if (warnings.length > 0 && !opts.acceptWarnings) return { ok: false, error: `Lịch còn ${warnings.length} cảnh báo. Xác nhận để công bố.` };
  Object.assign(r, { status: "published", publishedBy: ctx.user.id, publishedAt: toIsoVn(ctx.now) });
  recordAudit(db, { userId: ctx.user.id, action: "roster.publish", entityType: "roster", entityId: r.id, summary: `Công bố lịch tuần ${r.weekStart}`, before: { status: "draft" }, after: { status: "published", warnings: warnings.map((w) => w.message) } });
  return { ok: true, data: r };
}

function publishedAssignment(ctx: Ctx, id: ID): ShiftAssignment {
  const a = ctx.db.shiftAssignments.find((x) => x.id === id);
  if (!a) throw new NotFoundError("Không tìm thấy ca.");
  assertSiteInScope(ctx, a.siteId);
  return a;
}

/** Đánh vắng một ca đã công bố (người trực không tới hoặc báo nghỉ đột xuất) */
export function markAbsent(ctx: Ctx, assignmentId: ID, note: string): ActionResult<ShiftAssignment> {
  requireAny(ctx, "shift.manage", "shift.approve");
  const a = publishedAssignment(ctx, assignmentId);
  const r = ctx.db.rosters.find((x) => x.id === a.rosterId)!;
  if (r.status !== "published") return { ok: false, error: "Lịch còn nháp: bỏ ca hoặc đổi người trực tiếp trên lịch." };
  if (a.status !== "planned") return { ok: false, error: "Ca này đã đánh vắng trước đó." };
  if (new Date(a.plannedEnd) <= ctx.now) return { ok: false, error: "Ca đã kết thúc. Ghi nhận ở Chấm công." };
  const clean = note.trim();
  if (clean.length < 5) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { note: "Ghi lý do vắng (ít nhất 5 ký tự)" } };
  Object.assign(a, { status: "absent", absentAt: toIsoVn(ctx.now), note: clean });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "shift.absent", entityType: "shift_assignment", entityId: a.id, summary: `Đánh vắng ${empName(ctx.db, a.employeeId)} ngày ${a.shiftDate}`, before: { status: "planned" }, after: { status: "absent", note: clean } });
  return { ok: true, data: a };
}

/** Người có thể thay ca vắng (luật P7): cùng chi nhánh, còn làm việc, không vướng lỗi chặn; người cùng mục tiêu đứng trước */
export function replacementCandidates(ctx: Ctx, assignmentId: ID): ReplacementCandidate[] {
  requireAny(ctx, "shift.manage", "shift.approve");
  const a = publishedAssignment(ctx, assignmentId);
  const { db } = ctx;
  const week = weekStartOf(a.shiftDate);
  const branchId = db.sites.find((s) => s.id === a.siteId)!.branchId;
  const members = new Set(db.assignments.filter((x) => x.siteId === a.siteId && x.endDate === null).map((x) => x.employeeId));
  const candidates = db.employees.filter((e) => e.branchId === branchId && e.status === "active" && e.id !== a.employeeId && db.assignments.some((x) => x.employeeId === e.id && x.endDate === null));
  return rankReplacements(candidates.map((e) => {
    const trial = { ...toPlanned(a), id: "thu-thay", employeeId: e.id };
    const issues = checkFor(db, a.siteId, week, { add: [trial], removeIds: [a.id] });
    const blocking = [...new Set(issues.filter((i) => i.severity === "error" && i.employeeId === e.id && (i.shiftIds.includes(trial.id) || i.shiftIds.length === 0 || i.code === "weekly_rest")).map((i) => i.code))];
    const weekMinutes = db.shiftAssignments.filter((x) => x.employeeId === e.id && x.status === "planned" && x.shiftDate >= week && x.shiftDate <= addDays(week, 6))
      .reduce((n, x) => n + (Date.parse(x.plannedEnd) - Date.parse(x.plannedStart)) / 60_000 - x.breakMinutes, 0);
    return { employeeId: e.id, fullName: e.fullName, member: members.has(e.id), weekMinutes, blocking };
  }));
}

export function assignReplacement(ctx: Ctx, assignmentId: ID, employeeId: ID): ActionResult<ShiftAssignment> {
  requireAny(ctx, "shift.manage", "shift.approve");
  const a = publishedAssignment(ctx, assignmentId);
  if (a.status !== "absent") return { ok: false, error: a.status === "replaced" ? "Ca này đã có người thay." : "Đánh vắng ca trước khi chọn người thay." };
  if (!replacementCandidates(ctx, assignmentId).some((c) => c.employeeId === employeeId)) return { ok: false, error: "Người này không nhận được ca: trùng giờ, thiếu giờ nghỉ hoặc chứng chỉ." };
  const { db } = ctx;
  const r = db.rosters.find((x) => x.id === a.rosterId)!;
  const b = newAssignment(db, r, { employeeId, shiftTemplateId: a.shiftTemplateId, shiftDate: a.shiftDate, note: `Thay ${empName(db, a.employeeId)}`, source: "replacement", replacesAssignmentId: a.id });
  db.shiftAssignments.push(b);
  Object.assign(a, { status: "replaced", replacedAt: toIsoVn(ctx.now) });
  recordAudit(db, { userId: ctx.user.id, action: "shift.replace", entityType: "shift_assignment", entityId: a.id, summary: `${empName(db, employeeId)} thay ${empName(db, a.employeeId)} ngày ${a.shiftDate}`, before: { status: "absent" }, after: { status: "replaced", replacementId: b.id, employeeId } });
  return { ok: true, data: b };
}

export function saveStaffing(ctx: Ctx, siteId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "shift.manage");
  assertSiteInScope(ctx, siteId);
  const parsed = staffingSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (!templateOf(ctx.db, v.shiftTemplateId)?.active) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftTemplateId: "Ca mẫu không còn dùng" } };
  const req = { id: nextId("stf"), siteId, shiftTemplateId: v.shiftTemplateId, daysOfWeek: [...new Set(v.daysOfWeek)].sort(), headcount: v.headcount, effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo };
  ctx.db.staffing.push(req);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "staffing.add", entityType: "site", entityId: siteId, summary: `Thêm định biên ${req.headcount} người ca ${templateOf(ctx.db, v.shiftTemplateId)!.code}`, before: null, after: req });
  return { ok: true, data: undefined };
}

export interface OpenAbsence { assignment: AssignmentView; siteName: string; overdue: boolean }
/** Ca vắng chưa có người thay, trong phạm vi xem (Tổng quan và trang Phân ca dùng) */
export function openAbsences(ctx: Ctx): OpenAbsence[] {
  requirePerm(ctx, "shift.read");
  const { db } = ctx;
  return db.shiftAssignments.filter((a) => a.status === "absent" && inScope(ctx.scope, siteTarget(db, a.siteId)))
    .sort((a, b) => (a.absentAt ?? "").localeCompare(b.absentAt ?? ""))
    .map((a) => { const v = view(db, a, ctx.now); return { assignment: v, siteName: db.sites.find((s) => s.id === a.siteId)?.name ?? "", overdue: v.overdue }; });
}

