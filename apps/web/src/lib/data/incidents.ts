import { isActive } from "@/lib/domain/action-item";
import { INCIDENT_TYPES, incidentCode } from "@/lib/domain/incident";
import { incidentReportSchema, resolveIncidentSchema } from "@/lib/domain/incident-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, vnDateTime } from "@/lib/domain/time";
import type { AuditEntry, ID, Incident, ISODateTime } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { assigneeOptions, createActionItem, defaultAssignee, ensureIncidentAction, listActionItems, type ActionItemRow } from "./action-items";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { siteTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface IncidentRow {
  id: ID; code: string; siteId: ID; siteName: string; occurredAt: ISODateTime; severity: Incident["severity"]; incidentType: string; description: string;
  status: Incident["status"]; openItems: number; reporterName: string;
}
export interface IncidentDetail {
  incident: Incident; code: string; siteName: string; siteAddress: string; customerName: string; projectName: string; pointName: string | null; reporterName: string; photoUrls: string[];
  items: ActionItemRow[]; assignees: { value: ID; label: string }[]; defaultAssigneeId: ID; activity: AuditEntry[]; userNames: Record<ID, string>; can: { assign: boolean; resolve: boolean };
}

function reporterName(db: Db, i: Incident): string {
  return db.employees.find((e) => e.id === i.reportedBy)?.fullName ?? db.users.find((u) => u.id === i.reportedByUserId)?.displayName ?? "—";
}

export function listIncidents(ctx: Ctx): IncidentRow[] {
  requirePerm(ctx, "incident.read");
  const { db } = ctx;
  return db.incidents.filter((i) => inScope(ctx.scope, siteTarget(db, i.siteId))).map((i) => ({
    id: i.id, code: incidentCode(i.id), siteId: i.siteId, siteName: db.sites.find((s) => s.id === i.siteId)?.name ?? "", occurredAt: i.occurredAt, severity: i.severity,
    incidentType: i.incidentType, description: i.description, status: i.status, openItems: db.actionItems.filter((a) => a.incidentId === i.id && isActive(a)).length, reporterName: reporterName(db, i),
  })).sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.id.localeCompare(a.id));
}

function findIncident(ctx: Ctx, id: ID): Incident {
  const i = ctx.db.incidents.find((x) => x.id === id);
  if (!i) throw new NotFoundError("Không tìm thấy sự cố.");
  assertSiteInScope(ctx, i.siteId);
  return i;
}

export function getIncident(ctx: Ctx, id: ID): IncidentDetail {
  requirePerm(ctx, "incident.read");
  const incident = findIncident(ctx, id);
  const { db } = ctx;
  const site = db.sites.find((s) => s.id === incident.siteId)!;
  const sub = incident.submissionId ? db.submissions.find((s) => s.id === incident.submissionId) : undefined;
  const pointId = incident.details?.patrolPointId ?? db.slots.find((s) => s.id === sub?.slotId)?.patrolPointId;
  const manage = can(ctx.user, "action.manage") && incident.status !== "resolved";
  return {
    incident, code: incidentCode(id), siteName: site.name, siteAddress: site.address, customerName: db.customers.find((c) => c.id === site.customerId)?.name ?? "",
    projectName: db.projects.find((p) => p.id === incident.projectId)?.name ?? "—", pointName: db.patrolPoints.find((p) => p.id === pointId)?.name ?? null,
    reporterName: reporterName(db, incident), photoUrls: sub?.photoUrls ?? [],
    items: can(ctx.user, "action.read") ? listActionItems(ctx, { incidentId: id }) : [],
    assignees: assigneeOptions(db, incident.siteId), defaultAssigneeId: defaultAssignee(db, incident.siteId),
    activity: auditFor(db, "incident", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { assign: manage, resolve: manage },
  };
}

export function incidentFormOptions(ctx: Ctx): { sites: { value: ID; label: string }[]; points: Record<ID, { value: ID; label: string }[]> } {
  requirePerm(ctx, "incident.write");
  const sites = sitesInScope(ctx.db, ctx.user.scope);
  return {
    sites: sites.map((s) => ({ value: s.id, label: s.name })),
    points: Object.fromEntries(sites.map((s) => [s.id, ctx.db.patrolPoints.filter((p) => p.siteId === s.id && p.active).map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))])),
  };
}

export function reportIncident(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "incident.write");
  const parsed = incidentReportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  assertSiteInScope(ctx, v.siteId);
  const { db } = ctx;
  const fieldErrors: Record<string, string> = {};
  if (!(INCIDENT_TYPES as readonly string[]).includes(v.incidentType)) fieldErrors.incidentType = "Chọn loại sự cố";
  if (v.patrolPointId && db.patrolPoints.find((p) => p.id === v.patrolPointId)?.siteId !== v.siteId) fieldErrors.patrolPointId = "Điểm này không thuộc mục tiêu đã chọn";
  const occurred = vnDateTime(v.occurredDate, v.occurredTime);
  if (occurred.getTime() > ctx.now.getTime()) fieldErrors.occurredTime = "Thời điểm xảy ra không được sau hiện tại";
  if (Object.keys(fieldErrors).length) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const links = db.projectSites.filter((p) => p.siteId === v.siteId);
  const projectId = (links.find((p) => p.toDate === null) ?? links.at(-1))?.projectId;
  if (!projectId) return { ok: false, error: "Mục tiêu chưa thuộc dự án nào nên chưa ghi được sự cố." };
  const incident: Incident = {
    id: nextId("inc"), siteId: v.siteId, projectId, submissionId: null, reportedBy: ctx.user.employeeId ?? "", reportedByUserId: ctx.user.id, occurredAt: toIsoVn(occurred),
    severity: v.severity, incidentType: v.incidentType, description: v.narrative.length > 160 ? `${v.narrative.slice(0, 159)}…` : v.narrative, status: "open",
    details: {
      patrolPointId: v.patrolPointId || null, narrative: v.narrative, personsInvolved: v.personsInvolved, witnesses: v.witnesses, damage: v.damage,
      actionsTaken: v.actionsTaken, authoritiesNotified: v.authoritiesNotified, attachments: v.attachments,
    },
  };
  db.incidents.push(incident);
  recordAudit(db, { userId: ctx.user.id, action: "incident.create", entityType: "incident", entityId: incident.id, summary: `Báo sự cố ${incidentCode(incident.id)}: ${incident.incidentType}`, before: null, after: { ...incident } });
  ensureIncidentAction(db, incident, ctx.user.id, ctx.now);
  return { ok: true, data: { id: incident.id, code: incidentCode(incident.id) } };
}

/** Giao thêm việc ngoài việc tự sinh. Sự cố đang Mới chuyển sang Đang xử lý (Q5). */
export function assignIncidentAction(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "action.manage");
  const incident = findIncident(ctx, id);
  if (incident.status === "resolved") return { ok: false, error: "Sự cố đã đóng, không giao thêm việc." };
  const res = createActionItem(ctx, raw, { siteId: incident.siteId, projectId: incident.projectId, sourceType: "incident", incidentId: id });
  if (!res.ok) return res;
  const before = { status: incident.status };
  incident.status = "in_progress";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "incident.assign", entityType: "incident", entityId: id, summary: `Giao việc khắc phục ${res.data.code}`, before, after: { status: incident.status, actionItemId: res.data.id } });
  return res;
}

export function resolveIncident(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.manage");
  const incident = findIncident(ctx, id);
  if (incident.status === "resolved") return { ok: false, error: "Sự cố đã được đóng trước đó." };
  const open = ctx.db.actionItems.filter((a) => a.incidentId === id && isActive(a)).length;
  if (open > 0) return { ok: false, error: `Còn ${open} việc chưa xong. Hoàn thành hoặc hủy các việc trước khi đóng sự cố.` };
  const parsed = resolveIncidentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const before = { status: incident.status };
  Object.assign(incident, { status: "resolved", resolvedAt: toIsoVn(ctx.now), resolution: parsed.data.resolution });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "incident.resolve", entityType: "incident", entityId: id, summary: `Đóng sự cố ${incidentCode(id)}`, before, after: { status: "resolved", resolution: parsed.data.resolution } });
  return { ok: true, data: undefined };
}
