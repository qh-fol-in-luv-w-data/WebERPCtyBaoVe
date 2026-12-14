import { projectCreateSchema } from "@/lib/domain/customer-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import type { AuditEntry, Customer, ID, ISODate, Project } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { findCustomer, projectStatus } from "./customers";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { projectTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface ProjectRow { id: ID; code: string; name: string; customerId: ID; customerName: string; serviceType: string; startDate: ISODate; endDate: ISODate | null; status: Project["status"]; sites: number }
export interface ProjectDetail {
  project: Project; customer: Customer; branchName: string; sites: { id: ID; code: string; name: string; address: string; commanderName: string | null; fromDate: ISODate; toDate: ISODate | null }[];
  activity: AuditEntry[]; userNames: Record<ID, string>; can: { write: boolean };
}

const busy = (db: Db, siteId: ID) => db.projectSites.some((p) => p.siteId === siteId && p.toDate === null);

function findProject(ctx: Ctx, id: ID): Project {
  const p = ctx.db.projects.find((x) => x.id === id);
  if (!p) throw new NotFoundError("Không tìm thấy dự án.");
  if (!inScope(ctx.user.scope, projectTarget(ctx.db, id))) throw new ForbiddenError();
  return p;
}

export function listProjects(ctx: Ctx): ProjectRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  const visible = new Set(sitesInScope(db, ctx.scope).map((s) => s.id));
  return db.projects.filter((p) => inScope(ctx.scope, projectTarget(db, p.id))).map((p) => ({
    id: p.id, code: p.code, name: p.name, customerId: p.customerId, customerName: db.customers.find((c) => c.id === p.customerId)?.name ?? "", serviceType: p.serviceType, startDate: p.startDate, endDate: p.endDate, status: projectStatus(p, ctx.now),
    sites: db.projectSites.filter((x) => x.projectId === p.id && visible.has(x.siteId)).length,
  }));
}

export function getProject(ctx: Ctx, id: ID): ProjectDetail {
  requirePerm(ctx, "site.read");
  const project = findProject(ctx, id);
  const { db } = ctx;
  const visible = new Map(sitesInScope(db, ctx.user.scope).map((s) => [s.id, s]));
  return {
    project: { ...project, status: projectStatus(project, ctx.now) }, customer: db.customers.find((c) => c.id === project.customerId)!, branchName: db.branches.find((b) => b.id === project.branchId)?.name ?? "",
    sites: db.projectSites.filter((x) => x.projectId === id && visible.has(x.siteId)).map((x) => {
      const s = visible.get(x.siteId)!;
      const commander = db.assignments.find((a) => a.siteId === s.id && a.endDate === null && a.assignmentRole === "commander");
      return { id: s.id, code: s.code, name: s.name, address: s.address, commanderName: db.employees.find((e) => e.id === commander?.employeeId)?.fullName ?? null, fromDate: x.fromDate, toDate: x.toDate };
    }),
    activity: auditFor(db, "project", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { write: can(ctx.user, "customer.write") },
  };
}

/** Mục tiêu của khách hàng chưa thuộc dự án nào đang hiệu lực */
export function freeSiteOptions(ctx: Ctx, customerId: ID): { value: ID; label: string }[] {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  return sitesInScope(ctx.db, ctx.user.scope).filter((s) => s.customerId === customerId && !busy(ctx.db, s.id)).map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }));
}

export function createProject(ctx: Ctx, customerId: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "customer.write");
  const customer = findCustomer(ctx, customerId);
  const parsed = projectCreateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const { siteIds, ...v } = parsed.data;
  const sites = [...new Set(siteIds)].map((id) => sitesInScope(db, ctx.user.scope).find((s) => s.id === id && s.customerId === customerId));
  if (sites.some((s) => !s)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { siteIds: "Có mục tiêu không thuộc khách hàng này" } };
  const taken = sites.find((s) => busy(db, s!.id));
  if (taken) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { siteIds: `${taken.name} đang thuộc dự án khác` } };
  if (customer.status === "inactive") return { ok: false, error: "Khách hàng đã ngừng hợp tác." };
  const p: Project = { id: nextId("p"), code: `DA${String(db.projects.length + 1).padStart(2, "0")}`, customerId, branchId: customer.branchId, ...v, status: v.startDate > toVnDate(ctx.now) ? "planned" : "active" };
  db.projects.push(p);
  for (const s of sites) db.projectSites.push({ projectId: p.id, siteId: s!.id, fromDate: v.startDate, toDate: null });
  recordAudit(db, { userId: ctx.user.id, action: "project.create", entityType: "project", entityId: p.id, summary: `Tạo dự án ${p.code} – ${p.name}`, before: null, after: { ...p, siteIds } });
  return { ok: true, data: { id: p.id, code: p.code } };
}

/** Kết thúc hôm nay: đóng mục tiêu của dự án và dừng lịch tuần tra từ ngày mai. Ô đã sinh tới hết hôm nay giữ làm bằng chứng. */
export function endProject(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "customer.write");
  const p = findProject(ctx, id);
  if (p.status === "ended") return { ok: false, error: "Dự án đã kết thúc trước đó." };
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const before = { status: p.status, endDate: p.endDate };
  Object.assign(p, { status: "ended", endDate: today });
  for (const s of db.projectSites) if (s.projectId === id && s.toDate === null) s.toDate = today;
  for (const s of db.schedules) if (s.projectId === id && (s.effectiveTo === null || s.effectiveTo > today)) s.effectiveTo = today;
  db.slots = db.slots.filter((s) => s.projectId !== id || s.slotDate <= today);
  recordAudit(db, { userId: ctx.user.id, action: "project.end", entityType: "project", entityId: id, summary: `Kết thúc dự án ${p.code}`, before, after: { status: "ended", endDate: today } });
  return { ok: true, data: undefined };
}
