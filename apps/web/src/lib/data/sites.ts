import { generateSlots, summarizeStatuses, computeSlotStatus } from "@/lib/domain/patrol";
import { patrolPointSchema, patrolScheduleSchema } from "@/lib/domain/patrol-schema";
import { can } from "@/lib/domain/permissions";
import { addDays, toVnDate } from "@/lib/domain/time";
import type {
  AuditEntry, Branch, ChecklistTemplate, Customer, CustomerContact, DailyReport, ID, ISODate, PatrolPoint, PatrolSchedule, Project, Site,
} from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import type { ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { submissionIndex } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface SiteRow { id: ID; code: string; name: string; customerName: string; projectName: string; branchId: ID; branchName: string; commanderName: string | null; pointCount: number; compliance7d: number | null; status: Site["status"] }
export interface SiteDetail {
  site: Site; customer: Customer; project: Project; branch: Branch; commanderName: string | null; contacts: CustomerContact[];
  points: PatrolPoint[]; schedules: (PatrolSchedule & { pointName: string; checklistName: string })[]; checklists: ChecklistTemplate[];
  staff: { employeeId: ID; name: string; code: string; role: "Bảo vệ" | "Chỉ huy"; since: ISODate }[];
  reports: DailyReport[]; compliance7d: number | null; activity: AuditEntry[]; userNames: Record<ID, string>; can: { configure: boolean };
}

const projectOf = (db: Db, siteId: ID): Project | undefined => db.projects.find((p) => db.projectSites.some((ps) => ps.siteId === siteId && ps.projectId === p.id && ps.toDate === null));
const commanderOf = (db: Db, siteId: ID) => {
  const a = db.assignments.find((x) => x.siteId === siteId && x.endDate === null && x.assignmentRole === "commander");
  return a ? db.employees.find((e) => e.id === a.employeeId)?.fullName ?? null : null;
};

export function compliance7d(db: Db, siteId: ID, now: Date): number | null {
  const from = addDays(toVnDate(now), -6);
  const subs = submissionIndex(db);
  const statuses = db.slots.filter((s) => s.siteId === siteId && s.slotDate >= from && s.slotDate <= toVnDate(now)).map((s) => computeSlotStatus(s, subs.get(s.id), now));
  return summarizeStatuses(statuses).compliancePct;
}

export function listSiteRows(ctx: Ctx): SiteRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  return sitesInScope(db, ctx.scope).map((s) => ({
    id: s.id, code: s.code, name: s.name, customerName: db.customers.find((c) => c.id === s.customerId)?.name ?? "", projectName: projectOf(db, s.id)?.name ?? "—",
    branchId: s.branchId, branchName: db.branches.find((b) => b.id === s.branchId)?.name ?? "", commanderName: commanderOf(db, s.id),
    pointCount: db.patrolPoints.filter((p) => p.siteId === s.id && p.active).length, compliance7d: compliance7d(db, s.id, ctx.now), status: s.status,
  }));
}

export function getSiteDetail(ctx: Ctx, id: ID): SiteDetail {
  requirePerm(ctx, "site.read");
  const site = assertSiteInScope(ctx, id);
  const { db } = ctx;
  const points = db.patrolPoints.filter((p) => p.siteId === id);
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
    compliance7d: compliance7d(db, id, ctx.now), activity: auditFor(db, "site", id),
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

export function addPatrolSchedule(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "patrol.configure");
  assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const parsed = patrolScheduleSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const point = db.patrolPoints.find((p) => p.id === v.patrolPointId);
  if (!point || point.siteId !== siteId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { patrolPointId: "Điểm tuần tra không thuộc mục tiêu này" } };
  if (!db.checklists.some((c) => c.id === v.checklistTemplateId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checklistTemplateId: "Chọn checklist" } };
  const project = projectOf(db, siteId);
  if (!project) return { ok: false, error: "Mục tiêu chưa thuộc dự án nào đang hoạt động" };
  const schedule: PatrolSchedule = { id: nextId("sch"), projectId: project.id, siteId, ...v, daysOfWeek: [...new Set(v.daysOfWeek)].sort() };
  db.schedules.push(schedule);
  // Ngày đã sinh ô trước đó (thường là hôm nay/ngày mai) phải có ô của lịch mới
  // Không sinh ô hồi tố: chỉ từ hôm nay trở đi và chỉ ô chưa đến hạn
  const today = toVnDate(ctx.now);
  for (const date of db.slotDates) {
    if (date < today) continue;
    db.slots.push(...generateSlots(schedule, date).filter((sl) => Date.parse(sl.dueAt) > ctx.now.getTime()));
  }
  recordAudit(db, {
    userId: ctx.user.id, action: "patrol_schedule.create", entityType: "site", entityId: siteId,
    summary: `Thêm lịch tuần tra ${point.code}: ${v.windowStart}–${v.windowEnd}, mỗi ${v.intervalMinutes} phút, ân hạn ${v.graceMinutes} phút`, before: null, after: schedule,
  });
  return { ok: true, data: { id: schedule.id } };
}
