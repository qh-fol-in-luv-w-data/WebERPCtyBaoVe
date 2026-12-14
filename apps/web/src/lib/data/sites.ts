import { generateSlots, summarizeStatuses, computeSlotStatus, type Coverage } from "@/lib/domain/patrol";
import { patrolPointSchema, patrolScheduleSchema, windowMinutes } from "@/lib/domain/patrol-schema";
import { formatDate } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type {
  AuditEntry, Branch, ChecklistTemplate, Customer, CustomerContact, DailyReport, ID, Incident, ISODate, PatrolPoint, PatrolSchedule, Project, Site, WeeklyReport,
} from "@/lib/domain/types";
import { ensureSlotsFor, nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import type { ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { submissionIndex } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface SiteRow { id: ID; code: string; name: string; customerName: string; projectName: string; branchId: ID; branchName: string; commanderName: string | null; pointCount: number; compliance7d: number | null; coverage7d: Coverage; status: Site["status"] }
export interface SiteDetail {
  site: Site; customer: Customer; project: Project; branch: Branch; commanderName: string | null; contacts: CustomerContact[];
  points: PatrolPoint[]; schedules: (PatrolSchedule & { pointName: string; checklistName: string })[]; checklists: ChecklistTemplate[];
  staff: { employeeId: ID; name: string; code: string; role: "Bảo vệ" | "Chỉ huy"; since: ISODate }[];
  reports: DailyReport[]; weeklyReports: WeeklyReport[] | null; incidents: Incident[] | null; compliance7d: number | null; coverage7d: Coverage; activity: AuditEntry[]; userNames: Record<ID, string>; can: { configure: boolean };
}

const projectOf = (db: Db, siteId: ID): Project | undefined => db.projects.find((p) => db.projectSites.some((ps) => ps.siteId === siteId && ps.projectId === p.id && ps.toDate === null));
const commanderOf = (db: Db, siteId: ID) => {
  const a = db.assignments.find((x) => x.siteId === siteId && x.endDate === null && x.assignmentRole === "commander");
  return a ? db.employees.find((e) => e.id === a.employeeId)?.fullName ?? null : null;
};

/**
 * Tuân thủ 7 ngày gần nhất (gồm hôm nay). Sinh ô cho cả 7 ngày (Ruling F-4) để số liệu không đổi theo việc ai đã mở lưới ngày nào;
 * `coverage` = số ngày có ô / 7.
 */
export function compliance7d(db: Db, siteId: ID, now: Date): { pct: number | null; coverage: Coverage } {
  const today = toVnDate(now);
  const from = addDays(today, -6);
  for (let i = 0; i < 7; i++) ensureSlotsFor(addDays(from, i), db);
  const subs = submissionIndex(db);
  const slots = db.slots.filter((s) => s.siteId === siteId && s.slotDate >= from && s.slotDate <= today);
  return { pct: summarizeStatuses(slots.map((s) => computeSlotStatus(s, subs.get(s.id), now))).compliancePct, coverage: { days: new Set(slots.map((s) => s.slotDate)).size, total: 7 } };
}

export function listSiteRows(ctx: Ctx): SiteRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  return sitesInScope(db, ctx.scope).map((s) => { const c7 = compliance7d(db, s.id, ctx.now); return {
    id: s.id, code: s.code, name: s.name, customerName: db.customers.find((c) => c.id === s.customerId)?.name ?? "", projectName: projectOf(db, s.id)?.name ?? "—",
    branchId: s.branchId, branchName: db.branches.find((b) => b.id === s.branchId)?.name ?? "", commanderName: commanderOf(db, s.id),
    pointCount: db.patrolPoints.filter((p) => p.siteId === s.id && p.active).length, compliance7d: c7.pct, coverage7d: c7.coverage, status: s.status,
  }; });
}

export function getSiteDetail(ctx: Ctx, id: ID): SiteDetail {
  requirePerm(ctx, "site.read");
  const site = assertSiteInScope(ctx, id);
  const { db } = ctx;
  const points = db.patrolPoints.filter((p) => p.siteId === id);
  const c7 = compliance7d(db, id, ctx.now);
  return {
    site, customer: db.customers.find((c) => c.id === site.customerId)!, project: projectOf(db, id) ?? { id: "", code: "—", customerId: site.customerId, branchId: site.branchId, name: "—", serviceType: "—", startDate: "", endDate: null, status: "ended" }, branch: db.branches.find((b) => b.id === site.branchId)!,
    commanderName: commanderOf(db, id), contacts: db.contacts.filter((c) => c.customerId === site.customerId),
    points,
    schedules: db.schedules.filter((s) => s.siteId === id).map((s) => ({ ...s, pointName: points.find((p) => p.id === s.patrolPointId)?.name ?? "", checklistName: db.checklists.find((c) => c.id === s.checklistTemplateId)?.name ?? "" })),
    checklists: db.checklists,
    staff: db.assignments.filter((a) => a.siteId === id && a.endDate === null).map((a) => {
      const e = db.employees.find((x) => x.id === a.employeeId)!;
      return { employeeId: e.id, name: e.fullName, code: e.code, role: a.assignmentRole === "commander" ? "Chỉ huy" as const : "Bảo vệ" as const, since: a.startDate };
    }).sort((a, b) => (a.role === b.role ? a.code.localeCompare(b.code) : a.role === "Chỉ huy" ? -1 : 1)),
    reports: db.dailyReports.filter((r) => r.siteId === id).sort((a, b) => b.reportDate.localeCompare(a.reportDate)),
    weeklyReports: can(ctx.user, "weekly_report.read") ? db.weeklyReports.filter((r) => r.siteId === id && r.status !== "draft").sort((a, b) => b.weekStart.localeCompare(a.weekStart)) : null,
    incidents: can(ctx.user, "incident.read") ? db.incidents.filter((i) => i.siteId === id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)) : null,
    compliance7d: c7.pct, coverage7d: c7.coverage, activity: auditFor(db, "site", id),
    userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { configure: can(ctx.user, "patrol.configure") },
  };
}

export function addPatrolPoint(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "patrol.configure");
  const site = assertSiteInScope(ctx, siteId);
  const parsed = patrolPointSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const n = ctx.db.patrolPoints.filter((p) => p.siteId === siteId).length + 1;
  const point: PatrolPoint = { id: nextId("pt"), siteId, code: `${site.code}-P${n}`, name: parsed.data.name, instruction: parsed.data.instruction, active: true };
  ctx.db.patrolPoints.push(point);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "patrol_point.create", entityType: "site", entityId: siteId, summary: `Thêm điểm tuần tra ${point.code} – ${point.name}`, before: null, after: point });
  return { ok: true, data: { id: point.id, code: point.code } };
}

const WEEK_MIN = 7 * 1440;
const hhmmToMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Các khoảng [bắt đầu, kết thúc) tính bằng phút trong tuần (0 = 00:00 Chủ nhật); khung qua đêm kéo sang ngày sau */
function weeklyIntervals(s: Pick<PatrolSchedule, "daysOfWeek" | "windowStart" | "windowEnd">): [number, number][] {
  const len = windowMinutes(s.windowStart, s.windowEnd);
  return s.daysOfWeek.map((d) => { const a = d * 1440 + hhmmToMin(s.windowStart); return [a, a + len]; });
}
/** Hai lịch có ngày hiệu lực giao nhau và khung giờ chồng nhau (kể cả vòng qua cuối tuần) */
function schedulesOverlap(a: Pick<PatrolSchedule, "daysOfWeek" | "windowStart" | "windowEnd" | "effectiveFrom" | "effectiveTo">, b: typeof a): boolean {
  const datesMeet = (a.effectiveTo === null || b.effectiveFrom <= a.effectiveTo) && (b.effectiveTo === null || a.effectiveFrom <= b.effectiveTo);
  if (!datesMeet) return false;
  const ib = weeklyIntervals(b);
  return weeklyIntervals(a).some(([a0, a1]) => ib.some(([b0, b1]) => [-WEEK_MIN, 0, WEEK_MIN].some((k) => a0 < b1 + k && b0 + k < a1)));
}

export function addPatrolSchedule(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "patrol.configure");
  assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const parsed = patrolScheduleSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const point = db.patrolPoints.find((p) => p.id === v.patrolPointId);
  if (!point || point.siteId !== siteId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { patrolPointId: "Điểm tuần tra không thuộc mục tiêu này" } };
  if (!point.active) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { patrolPointId: "Điểm tuần tra đã ngưng hoạt động" } };
  const project = projectOf(db, siteId);
  if (!project) return { ok: false, error: "Mục tiêu chưa thuộc dự án nào đang hoạt động" };
  const today = toVnDate(ctx.now);
  // Không nhận lịch hồi tố: số liệu các ngày đã qua là bằng chứng tuân thủ (Ruling 25)
  if (v.effectiveFrom < today) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { effectiveFrom: `Ngày bắt đầu hiệu lực không được trước hôm nay (${formatDate(today)})` } };
  // Lịch chồng giờ cùng điểm sinh hai ô cùng lúc cho một điểm: chặn ở server
  const clash = db.schedules.find((s) => s.patrolPointId === point.id && (s.effectiveTo === null || s.effectiveTo >= today) && schedulesOverlap(s, v));
  if (clash) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { windowStart: `Trùng khung giờ với lịch đang hiệu lực của điểm này (${clash.windowStart}–${clash.windowEnd})` } };
  if (!db.checklists.some((c) => c.id === v.checklistTemplateId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checklistTemplateId: "Chọn checklist" } };
  const schedule: PatrolSchedule = { id: nextId("sch"), projectId: project.id, siteId, ...v, daysOfWeek: [...new Set(v.daysOfWeek)].sort(), createdAt: toIsoVn(ctx.now) };
  db.schedules.push(schedule);
  // Ngày đã sinh ô trước đó (thường là hôm nay/ngày mai) phải có ô của lịch mới.
  // generateSlots tự bỏ ngày trước ngày tạo và ô đã đến hạn trước giờ tạo (createdAt) nên không sinh ô hồi tố.
  for (const date of db.slotDates) db.slots.push(...generateSlots(schedule, date));
  recordAudit(db, {
    userId: ctx.user.id, action: "patrol_schedule.create", entityType: "site", entityId: siteId,
    summary: `Thêm lịch tuần tra ${point.code}: ${v.windowStart}–${v.windowEnd}, mỗi ${v.intervalMinutes} phút, ân hạn ${v.graceMinutes} phút`, before: null, after: schedule,
  });
  return { ok: true, data: { id: schedule.id } };
}
