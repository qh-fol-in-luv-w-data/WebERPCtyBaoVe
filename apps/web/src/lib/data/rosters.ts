import { can, inScope } from "@/lib/domain/permissions";
import { staffingSchema, shiftAssignmentSchema } from "@/lib/domain/dot3-schemas";
import { geoAffinity } from "@/lib/domain/geo";
import { canPublish, employeeScheduleErrors, NORMAL_WEEK_HOURS, rankReplacements, replacementOverdue, rosterIssues, type PlannedShift, type ReplacementCandidate, type RosterIssue } from "@/lib/domain/shift";
import { addDays, isRealDate, toIsoVn, toVnDate, vnDateTime, weekStartOf } from "@/lib/domain/time";
import type { ID, ISODate, Roster, RosterStatus, ShiftAssignment, ShiftTemplate } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { plannedTimes, rosterCheckInput, toPlanned } from "@/lib/mock/roster-check";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { assertPeriodOpen } from "./payroll-guard";
import { siteTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface RosterWeekRow {
  siteId: ID; siteName: string; branchName: string; rosterId: ID | null; status: RosterStatus | "none";
  shifts: number; gaps: number; errors: number; warnings: number; openAbsences: number;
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
  people: { id: ID; name: string; code: string; member: boolean }[];
  previousWeekShifts: number;
  can: { manage: boolean; approve: boolean };
}

const MSG_PUBLISHED = "Lịch đã công bố. Đánh vắng và chọn người thay.";

export function hasLiveAttendance(db: Pick<Db, "attendance">, assignmentId: ID): boolean {
  return db.attendance.some((r) => r.shiftAssignmentId === assignmentId && r.status !== "rejected");
}

/** Lỗi chặn của một ca giả định khi thay người hoặc duyệt nhường ca, gồm cả ranh giới tuần kế tiếp (M3) */
export function blockingIssuesForTrial(db: Db, trial: PlannedShift, removeIds: ID[] = []): RosterIssue[] {
  const week = weekStartOf(trial.shiftDate);
  const issues = checkFor(db, trial.siteId, week, { add: [trial], removeIds }).filter(
    (i) => i.severity === "error" && i.employeeId === trial.employeeId && (i.shiftIds.includes(trial.id) || i.shiftIds.length === 0 || i.code === "weekly_rest"),
  );
  const nextW = addDays(week, 7);
  if (trial.end.getTime() > vnDateTime(nextW, "00:00").getTime()) {
    const removed = new Set(removeIds);
    const from = addDays(nextW, -1), to = addDays(nextW, 7);
    const empShifts = db.shiftAssignments
      .filter((x) => x.employeeId === trial.employeeId && x.status === "planned" && !removed.has(x.id) && x.shiftDate >= from && x.shiftDate <= to)
      .map(toPlanned);
    empShifts.push(trial);
    const nextOnly = empShifts.filter((x) => x.id !== trial.id && x.shiftDate >= nextW && x.shiftDate <= addDays(nextW, 6));
    if (nextOnly.length > 0) issues.push(...employeeScheduleErrors(empShifts, nextW, trial.employeeId, empName(db, trial.employeeId)));
  }
  return issues;
}

/** Lỗi và cảnh báo của lịch một mục tiêu, một tuần (dùng chung cho đổi ca) */
export function checkFor(db: Db, siteId: ID, weekStart: ISODate, extra?: { add?: PlannedShift[]; removeIds?: ID[] }): RosterIssue[] {
  return rosterIssues(rosterCheckInput(db, siteId, weekStart, extra));
}

const rosterOf = (db: Db, siteId: ID, weekStart: ISODate) => db.rosters.find((r) => r.siteId === siteId && r.weekStart === weekStart) ?? null;
const templateOf = (db: Db, id: ID) => db.shiftTemplates.find((t) => t.id === id);
const empName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "";

function copyablePrevShifts(db: Db, siteId: ID, weekStart: ISODate, today: ISODate): ShiftAssignment[] | null {
  const prev = rosterOf(db, siteId, addDays(weekStart, -7));
  if (!prev || prev.status !== "published") return null;
  return db.shiftAssignments.filter((a) => {
    if (a.rosterId !== prev.id || a.status === "replaced") return false;
    if (addDays(a.shiftDate, 7) < today) return false;
    const e = db.employees.find((x) => x.id === a.employeeId);
    const t = templateOf(db, a.shiftTemplateId);
    return Boolean(e && e.status !== "terminated" && t?.active);
  });
}

function assertWeekStart(weekStart: string): asserts weekStart is ISODate {
  if (!isRealDate(weekStart) || weekStartOf(weekStart) !== weekStart) throw new NotFoundError("Không tìm thấy tuần.");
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

function computeWeekGaps(db: Db, siteId: ID, days: ISODate[], assignments: readonly Pick<ShiftAssignment, "shiftDate" | "shiftTemplateId" | "status">[]): RosterGap[] {
  const reqs = db.staffing.filter((r) => r.siteId === siteId && r.effectiveFrom <= days[6]! && (r.effectiveTo === null || r.effectiveTo >= days[0]!));
  const gaps: RosterGap[] = [];
  for (const date of days) {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const r of reqs) {
      if (!r.daysOfWeek.includes(dow) || r.effectiveFrom > date || (r.effectiveTo !== null && r.effectiveTo < date)) continue;
      const have = assignments.filter((a) => a.shiftDate === date && a.shiftTemplateId === r.shiftTemplateId && a.status === "planned").length;
      if (have < r.headcount) gaps.push({ date, templateId: r.shiftTemplateId, templateCode: templateOf(db, r.shiftTemplateId)?.code ?? "", missing: r.headcount - have });
    }
  }
  return gaps;
}

export function listRosterWeeks(ctx: Ctx, weekStart: ISODate): RosterWeekRow[] {
  requirePerm(ctx, "shift.read");
  assertWeekStart(weekStart);
  const { db } = ctx;
  const days = Array.from({ length: 7 }, (_, d) => addDays(weekStart, d));
  return sitesInScope(db, ctx.scope).filter((s) => s.status === "active").map((s) => {
    const r = rosterOf(db, s.id, weekStart);
    const list = r ? db.shiftAssignments.filter((a) => a.rosterId === r.id) : [];
    const issues = checkFor(db, s.id, weekStart);
    const gaps = computeWeekGaps(db, s.id, days, list).reduce((n, g) => n + g.missing, 0);
    return {
      siteId: s.id, siteName: s.name, branchName: db.branches.find((b) => b.id === s.branchId)?.name ?? "", rosterId: r?.id ?? null, status: r?.status ?? "none",
      shifts: list.filter((a) => a.status !== "replaced").length, gaps, errors: issues.filter((i) => i.severity === "error").length,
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
  const gaps = computeWeekGaps(db, siteId, days, assignments);
  const people = db.employees
    .filter((e) => e.branchId === site.branchId && e.status !== "terminated")
    .map((e) => ({ id: e.id, name: e.fullName, code: e.code, member: members.has(e.id) }))
    .sort((a, b) => Number(b.member) - Number(a.member) || a.code.localeCompare(b.code));
  const copyable = copyablePrevShifts(db, siteId, weekStart, today);
  const manage = can(ctx.user, "shift.manage");
  return {
    siteId, siteName: site.name, weekStart, days, today, roster, status: roster?.status ?? "none",
    editable: manage && roster?.status !== "published" && days[6]! >= today,
    rows, assignments, issues, gaps,
    staffing: reqs.map((r) => ({ id: r.id, templateCode: templateOf(db, r.shiftTemplateId)?.code ?? "", templateName: templateOf(db, r.shiftTemplateId)?.name ?? "", daysOfWeek: r.daysOfWeek, headcount: r.headcount, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo })),
    templates: db.shiftTemplates.filter((t) => t.active).map(({ id, code, name, startTime, endTime }) => ({ id, code, name, startTime, endTime })),
    people,
    previousWeekShifts: copyable ? copyable.length : 0,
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
  const site = assertSiteInScope(ctx, siteId);
  const parsed = shiftAssignmentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (v.shiftDate < toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftDate: "Không xếp ca vào ngày đã qua" } };
  const t = templateOf(db, v.shiftTemplateId);
  if (!t?.active) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftTemplateId: "Ca mẫu không còn dùng" } };
  const e = db.employees.find((x) => x.id === v.employeeId);
  if (!e || e.status === "terminated") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Nhân viên không còn làm việc" } };
  if (e.branchId !== site.branchId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Nhân viên thuộc chi nhánh khác" } };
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
  if (addDays(r.weekStart, 6) < toVnDate(ctx.now)) return { ok: false, error: "Tuần này đã qua, không sửa lịch được." };
  if (r.status === "published") return { ok: false, error: MSG_PUBLISHED };
  db.shiftAssignments.splice(db.shiftAssignments.indexOf(a), 1);
  recordAudit(db, { userId: ctx.user.id, action: "shift.unassign", entityType: "roster", entityId: r.id, summary: `Bỏ ca của ${empName(db, a.employeeId)} ngày ${a.shiftDate}`, before: { assignmentId: a.id, employeeId: a.employeeId, shiftDate: a.shiftDate }, after: null });
  return { ok: true, data: undefined };
}

/** Sao chép ca tuần trước sang tuần trống (luật P4, M1). Chỉ chép từ tuần đã công bố và không chép ca vào ngày đã qua. */
export function copyPreviousWeek(ctx: Ctx, siteId: ID, weekStart: ISODate): ActionResult<{ copied: number; skipped: number }> {
  requirePerm(ctx, "shift.manage");
  assertWeekStart(weekStart);
  assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const target = rosterOf(db, siteId, weekStart);
  if (target && db.shiftAssignments.some((a) => a.rosterId === target.id)) return { ok: false, error: "Tuần này đã có ca. Chỉ sao chép vào tuần trống." };
  const prev = rosterOf(db, siteId, addDays(weekStart, -7));
  if (!prev || prev.status !== "published") return { ok: false, error: "Tuần trước chưa có lịch đã công bố để sao chép." };
  const source = db.shiftAssignments.filter((a) => a.rosterId === prev.id && a.status !== "replaced");
  if (source.length === 0) return { ok: false, error: "Tuần trước chưa có ca nào để sao chép." };
  const today = toVnDate(ctx.now);
  const roster = editableRoster(ctx, siteId, weekStart);
  if (!roster.ok) return roster;
  let copied = 0, skipped = 0;
  for (const a of source) {
    const nextDate = addDays(a.shiftDate, 7);
    if (nextDate < today) continue;
    const e = db.employees.find((x) => x.id === a.employeeId);
    const t = templateOf(db, a.shiftTemplateId);
    if (!e || e.status === "terminated" || !t?.active) { skipped++; continue; }
    db.shiftAssignments.push(newAssignment(db, roster.data, { employeeId: a.employeeId, shiftTemplateId: a.shiftTemplateId, shiftDate: nextDate, note: "", source: "copied" }));
    copied++;
  }
  recordAudit(db, { userId: ctx.user.id, action: "roster.copy", entityType: "roster", entityId: roster.data.id, summary: `Sao chép ${copied} ca từ tuần trước`, before: null, after: { copied, skipped } });
  return { ok: true, data: { copied, skipped } };
}

/** Xếp ca tự động toàn tuần (R8): điền các ô còn thiếu theo định biên, chặn lệch tỉnh/TP, ưu tiên cùng quận/huyện + cùng mục tiêu, tôn trọng giờ nghỉ, cân bằng giờ tuần và thử đổi chéo 1 bước cho ca sát nút */
export function autoScheduleWeek(ctx: Ctx, siteId: ID, weekStart: ISODate): ActionResult<{ assigned: number; unfilled: number }> {
  requirePerm(ctx, "shift.manage");
  assertWeekStart(weekStart);
  const site = assertSiteInScope(ctx, siteId);
  const roster = editableRoster(ctx, siteId, weekStart);
  if (!roster.ok) return roster;

  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const days = Array.from({ length: 7 }, (_, d) => addDays(weekStart, d));
  const current = db.shiftAssignments.filter((a) => a.rosterId === roster.data.id && a.status === "planned");
  const gaps = computeWeekGaps(db, siteId, days, current)
    .filter((g) => g.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (templateOf(db, a.templateId)?.startTime ?? "").localeCompare(templateOf(db, b.templateId)?.startTime ?? ""));

  if (gaps.length === 0) return { ok: false, error: "Tuần này đã đủ quân số theo định biên." };

  const members = new Set(db.assignments.filter((a) => a.siteId === siteId && a.startDate <= days[6]! && (a.endDate === null || a.endDate >= weekStart)).map((a) => a.employeeId));
  const branchEmployees = db.employees.filter((e) => e.branchId === site.branchId && e.status === "active");
  const geoByEmp = new Map(branchEmployees.map((e) => [e.id, geoAffinity(e.currentAddress || e.permanentAddress, site.address)]));
  const candidates = branchEmployees.filter((e) => geoByEmp.get(e.id)!.compatible);
  const weekMinutesOf = (empId: ID) =>
    db.shiftAssignments
      .filter((a) => a.employeeId === empId && a.status === "planned" && a.shiftDate >= weekStart && a.shiftDate <= days[6]!)
      .reduce((n, a) => n + (Date.parse(a.plannedEnd) - Date.parse(a.plannedStart)) / 60_000 - a.breakMinutes, 0);

  let assigned = 0;
  let unfilled = 0;
  let seq = 0;
  const autoCreatedIds = new Set<ID>();
  const remainingGaps: Array<{ date: ISODate; templateId: ID }> = [];

  for (const g of gaps) {
    const times = plannedTimes(db, g.templateId, g.date);
    const shiftMin = (times.end.getTime() - times.start.getTime()) / 60_000 - times.breakMinutes;
    for (let k = 0; k < g.missing; k++) {
      const ranked = [...candidates].sort((a, b) => {
        const minA = weekMinutesOf(a.id);
        const minB = weekMinutesOf(b.id);
        const underA = Number(minA + shiftMin <= NORMAL_WEEK_HOURS * 60);
        const underB = Number(minB + shiftMin <= NORMAL_WEEK_HOURS * 60);
        const geoA = geoByEmp.get(a.id)!.score;
        const geoB = geoByEmp.get(b.id)!.score;
        return underB - underA || Number(members.has(b.id)) - Number(members.has(a.id)) || geoB - geoA || minA - minB || a.code.localeCompare(b.code);
      });
      let picked: (typeof candidates)[number] | null = null;
      for (const emp of ranked) {
        if (db.shiftAssignments.some((a) => a.rosterId === roster.data.id && a.employeeId === emp.id && a.shiftDate === g.date && a.shiftTemplateId === g.templateId && a.status === "planned")) {
          continue;
        }
        const trial: PlannedShift = { id: `auto-${++seq}`, employeeId: emp.id, siteId, shiftDate: g.date, templateId: g.templateId, start: times.start, end: times.end, breakMinutes: times.breakMinutes };
        if (blockingIssuesForTrial(db, trial).length > 0) continue;
        picked = emp;
        break;
      }
      if (!picked) {
        unfilled++;
        remainingGaps.push({ date: g.date, templateId: g.templateId });
        continue;
      }
      const created = newAssignment(db, roster.data, { employeeId: picked.id, shiftTemplateId: g.templateId, shiftDate: g.date, note: "Xếp tự động", source: "auto" });
      db.shiftAssignments.push(created);
      autoCreatedIds.add(created.id);
      assigned++;
    }
  }

  // Hoán đổi 1 bước (1-swap repair): thử chuyển một ca tự động của người rảnh ở slot khác để lấp ô còn thiếu
  for (const gap of remainingGaps) {
    const gapTimes = plannedTimes(db, gap.templateId, gap.date);
    const autoPool = db.shiftAssignments.filter((a) => autoCreatedIds.has(a.id) && a.status === "planned" && (a.shiftDate !== gap.date || a.shiftTemplateId !== gap.templateId));
    for (const existing of autoPool) {
      const origEmpId = existing.employeeId;
      if (db.shiftAssignments.some((a) => a.rosterId === roster.data.id && a.employeeId === origEmpId && a.shiftDate === gap.date && a.shiftTemplateId === gap.templateId && a.status === "planned")) {
        continue;
      }
      const moveTrial: PlannedShift = { id: `swap-new-${++seq}`, employeeId: origEmpId, siteId, shiftDate: gap.date, templateId: gap.templateId, start: gapTimes.start, end: gapTimes.end, breakMinutes: gapTimes.breakMinutes };
      if (blockingIssuesForTrial(db, moveTrial, [existing.id]).length > 0) continue;

      const existTimes = plannedTimes(db, existing.shiftTemplateId, existing.shiftDate);
      const sortedAlts = [...candidates].filter((c) => c.id !== origEmpId).sort((a, b) => {
        const geoDiff = geoByEmp.get(b.id)!.score - geoByEmp.get(a.id)!.score;
        return Number(members.has(b.id)) - Number(members.has(a.id)) || geoDiff || weekMinutesOf(a.id) - weekMinutesOf(b.id) || a.code.localeCompare(b.code);
      });
      let altPicked: (typeof candidates)[number] | null = null;
      for (const alt of sortedAlts) {
        if (db.shiftAssignments.some((a) => a.rosterId === roster.data.id && a.employeeId === alt.id && a.shiftDate === existing.shiftDate && a.shiftTemplateId === existing.shiftTemplateId && a.status === "planned")) {
          continue;
        }
        const altTrial: PlannedShift = { id: `swap-alt-${++seq}`, employeeId: alt.id, siteId, shiftDate: existing.shiftDate, templateId: existing.shiftTemplateId, start: existTimes.start, end: existTimes.end, breakMinutes: existTimes.breakMinutes };
        if (blockingIssuesForTrial(db, altTrial, [existing.id]).length === 0) {
          altPicked = alt;
          break;
        }
      }
      if (!altPicked) continue;

      existing.employeeId = altPicked.id;
      const repaired = newAssignment(db, roster.data, { employeeId: origEmpId, shiftTemplateId: gap.templateId, shiftDate: gap.date, note: "Xếp tự động", source: "auto" });
      db.shiftAssignments.push(repaired);
      autoCreatedIds.add(repaired.id);
      assigned++;
      unfilled--;
      break;
    }
  }

  if (assigned > 0) {
    recordAudit(db, {
      userId: ctx.user.id,
      action: "roster.auto_schedule",
      entityType: "roster",
      entityId: roster.data.id,
      summary: `Xếp ca tự động tuần ${weekStart}: ${assigned} ca${unfilled ? `, còn thiếu ${unfilled}` : ""}`,
      before: null,
      after: { assigned, unfilled },
    });
  }
  return { ok: true, data: { assigned, unfilled } };
}

export function publishRoster(ctx: Ctx, rosterId: ID, opts: { acceptWarnings: boolean }): ActionResult<Roster> {
  requirePerm(ctx, "shift.manage");
  const { db } = ctx;
  const r = db.rosters.find((x) => x.id === rosterId);
  if (!r) throw new NotFoundError("Không tìm thấy lịch.");
  assertSiteInScope(ctx, r.siteId);
  if (addDays(r.weekStart, 6) < toVnDate(ctx.now)) return { ok: false, error: "Tuần này đã qua, không công bố lịch được." };
  if (r.status === "published") return { ok: false, error: "Lịch đã công bố trước đó." };
  if (!db.shiftAssignments.some((a) => a.rosterId === r.id)) return { ok: false, error: "Lịch chưa có ca nào." };
  const issues = [...checkFor(db, r.siteId, r.weekStart)];
  const nextW = addDays(r.weekStart, 7);
  const nextStartMs = vnDateTime(nextW, "00:00").getTime();
  for (const a of db.shiftAssignments) {
    if (a.rosterId !== r.id || a.status !== "planned" || Date.parse(a.plannedEnd) <= nextStartMs) continue;
    issues.push(...blockingIssuesForTrial(db, toPlanned(a), [a.id]));
  }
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
  requirePerm(ctx, "shift.manage");
  const a = publishedAssignment(ctx, assignmentId);
  assertPeriodOpen(ctx.db, a.shiftDate);
  const r = ctx.db.rosters.find((x) => x.id === a.rosterId)!;
  if (r.status !== "published") return { ok: false, error: "Lịch còn nháp: bỏ ca hoặc đổi người trực tiếp trên lịch." };
  if (a.status !== "planned") return { ok: false, error: "Ca này đã đánh vắng trước đó." };
  if (hasLiveAttendance(ctx.db, a.id)) return { ok: false, error: "Ca đã có bản chấm công. Từ chối bản đó ở Chấm công trước khi đánh vắng." };
  if (new Date(a.plannedEnd) <= ctx.now) return { ok: false, error: "Ca đã kết thúc. Ghi nhận ở Chấm công." };
  const clean = note.trim();
  if (clean.length < 5) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { note: "Ghi lý do vắng (ít nhất 5 ký tự)" } };
  Object.assign(a, { status: "absent", absentAt: toIsoVn(ctx.now), note: clean });
  for (const s of ctx.db.swapRequests) {
    if (s.fromAssignmentId === a.id && (s.status === "pending" || s.status === "accepted")) {
      Object.assign(s, { status: "cancelled", decisionNote: "Ca đã đánh vắng." });
    }
  }
  recordAudit(ctx.db, { userId: ctx.user.id, action: "shift.absent", entityType: "shift_assignment", entityId: a.id, summary: `Đánh vắng ${empName(ctx.db, a.employeeId)} ngày ${a.shiftDate}`, before: { status: "planned" }, after: { status: "absent", note: clean } });
  return { ok: true, data: a };
}

/** Người có thể thay ca vắng (luật P7): cùng chi nhánh, đúng địa bàn, còn làm việc, không vướng lỗi chặn; người cùng mục tiêu đứng trước */
export function replacementCandidates(ctx: Ctx, assignmentId: ID): ReplacementCandidate[] {
  requirePerm(ctx, "shift.manage");
  const a = publishedAssignment(ctx, assignmentId);
  const { db } = ctx;
  const week = weekStartOf(a.shiftDate);
  const site = db.sites.find((s) => s.id === a.siteId)!;
  const branchId = site.branchId;
  const members = new Set(db.assignments.filter((x) => x.siteId === a.siteId && x.endDate === null).map((x) => x.employeeId));
  const candidates = db.employees.filter((e) => e.branchId === branchId && e.status === "active" && e.id !== a.employeeId && geoAffinity(e.currentAddress || e.permanentAddress, site.address).compatible);
  return rankReplacements(candidates.map((e) => {
    const trial = { ...toPlanned(a), id: "thu-thay", employeeId: e.id };
    const blocking = [...new Set(blockingIssuesForTrial(db, trial, [a.id]).map((i) => i.code))];
    const weekMinutes = db.shiftAssignments.filter((x) => x.employeeId === e.id && x.status === "planned" && x.shiftDate >= week && x.shiftDate <= addDays(week, 6))
      .reduce((n, x) => n + (Date.parse(x.plannedEnd) - Date.parse(x.plannedStart)) / 60_000 - x.breakMinutes, 0);
    const geo = geoAffinity(e.currentAddress || e.permanentAddress, site.address);
    return { employeeId: e.id, fullName: e.fullName, member: members.has(e.id), weekMinutes, blocking, geoScore: geo.score, geoLabel: geo.label };
  }));
}

export function assignReplacement(ctx: Ctx, assignmentId: ID, employeeId: ID): ActionResult<ShiftAssignment> {
  requirePerm(ctx, "shift.manage");
  const a = publishedAssignment(ctx, assignmentId);
  assertPeriodOpen(ctx.db, a.shiftDate);
  if (new Date(a.plannedEnd) <= ctx.now) return { ok: false, error: "Ca đã kết thúc, không chọn người thay được." };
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
  const overlap = ctx.db.staffing.some((r) =>
    r.siteId === siteId && r.shiftTemplateId === v.shiftTemplateId
    && r.daysOfWeek.some((d) => v.daysOfWeek.includes(d))
    && (r.effectiveTo === null || v.effectiveFrom <= r.effectiveTo)
    && (v.effectiveTo === null || r.effectiveFrom <= v.effectiveTo));
  if (overlap) return { ok: false, error: "Định biên trùng ca, ngày trong tuần và khoảng hiệu lực với định biên đã có." };
  const req = { id: nextId("stf"), siteId, shiftTemplateId: v.shiftTemplateId, daysOfWeek: [...new Set(v.daysOfWeek)].sort(), headcount: v.headcount, effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo };
  ctx.db.staffing.push(req);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "staffing.add", entityType: "site", entityId: siteId, summary: `Thêm định biên ${req.headcount} người ca ${templateOf(ctx.db, v.shiftTemplateId)!.code}`, before: null, after: req });
  return { ok: true, data: undefined };
}

export function endStaffing(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "shift.manage");
  const r = ctx.db.staffing.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy định biên.");
  assertSiteInScope(ctx, r.siteId);
  const effectiveTo = typeof (raw as { effectiveTo?: unknown } | null)?.effectiveTo === "string" ? (raw as { effectiveTo: string }).effectiveTo.trim() : "";
  const today = toVnDate(ctx.now);
  if (!isRealDate(effectiveTo)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { effectiveTo: "Chọn ngày kết thúc hợp lệ" } };
  if (effectiveTo < today) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { effectiveTo: "Ngày kết thúc không được ở quá khứ" } };
  if (effectiveTo < r.effectiveFrom) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { effectiveTo: "Ngày kết thúc phải từ ngày bắt đầu trở đi" } };
  const before = { effectiveTo: r.effectiveTo };
  r.effectiveTo = effectiveTo;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "staffing.end", entityType: "site", entityId: r.siteId, summary: `Đặt ngày kết thúc định biên ${templateOf(ctx.db, r.shiftTemplateId)?.code ?? ""}: ${effectiveTo}`, before, after: { effectiveTo } });
  return { ok: true, data: undefined };
}

export function deleteStaffing(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "shift.manage");
  const i = ctx.db.staffing.findIndex((x) => x.id === id);
  if (i < 0) throw new NotFoundError("Không tìm thấy định biên.");
  const r = ctx.db.staffing[i]!;
  assertSiteInScope(ctx, r.siteId);
  if (r.effectiveFrom < toVnDate(ctx.now)) return { ok: false, error: "Định biên đã áp dụng. Đặt ngày kết thúc thay vì xóa." };
  ctx.db.staffing.splice(i, 1);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "staffing.delete", entityType: "site", entityId: r.siteId, summary: `Xóa định biên ${templateOf(ctx.db, r.shiftTemplateId)?.code ?? ""}`, before: r, after: null });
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

