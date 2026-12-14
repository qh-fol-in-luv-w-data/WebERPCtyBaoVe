import {
  type ActionRight, ACTION_SOURCE_LABEL, ACTION_STATUS_LABEL, actionCode, allowedTransitions, carriedWeeks, isActive, isOverdue, pickDefaultAssignee,
} from "@/lib/domain/action-item";
import { actionItemSchema, actionReviewSchema, actionStatusSchema, reassignSchema } from "@/lib/domain/action-schema";
import { formatDate } from "@/lib/domain/format";
import { INCIDENT_DUE_DAYS, incidentCode } from "@/lib/domain/incident";
import { can, inScope, ROLE_LABEL } from "@/lib/domain/permissions";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ActionItem, ActionSource, ActionStatus, ID, Incident, ISODate, ISODateTime } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { siteTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface ActionItemRow {
  id: ID; code: string; title: string; description: string; sourceType: ActionSource; sourceLabel: string; sourceHref: string | null;
  siteId: ID; siteName: string; assigneeUserId: ID; assigneeName: string; dueDate: ISODate; status: ActionStatus; overdue: boolean;
  createdAt: ISODateTime; closedAt: ISODateTime | null; resolution: string | null; returnNote: string | null; carriedWeeks: number; canUpdate: boolean; canManage: boolean;
  /** Trạng thái người đang xem chuyển tới được */
  next: ActionStatus[];
  /** Người giao lại được; rỗng khi người xem không quản lý việc hoặc việc không còn giao lại được */
  assignees: { value: ID; label: string }[];
}
export interface ActionItemFilter { siteId?: ID; sourceType?: ActionSource; statuses?: ActionStatus[]; incidentId?: ID; weeklyReportId?: ID; surveyResponseId?: ID; mine?: boolean }
/** Nguồn của việc; mục tiêu luôn bắt buộc (ERD: action_item.site_id) */
export interface ActionItemLink { siteId: ID; sourceType: ActionSource; projectId?: ID | null; incidentId?: ID; weeklyReportId?: ID; surveyAnswerId?: ID }

function rights(ctx: Ctx, it: ActionItem): { canManage: boolean; canUpdate: boolean } {
  const canManage = can(ctx.user, "action.manage") && inScope(ctx.user.scope, siteTarget(ctx.db, it.siteId));
  return { canManage, canUpdate: canManage || (can(ctx.user, "action.update") && it.assigneeUserId === ctx.user.id) };
}

function lastReporterId(db: Db, it: ActionItem): ID | null {
  if (it.reportedBy) return it.reportedBy;
  for (let i = db.audit.length - 1; i >= 0; i--) {
    const a = db.audit[i]!;
    if (a.entityType !== "action_item" || a.entityId !== it.id || a.action !== "action_item.status") continue;
    const st = (a.after as { status?: string } | null)?.status;
    if (st === "pending_confirm") return a.userId;
    if (st === "open" || st === "done" || st === "cancelled") break;
  }
  return null;
}

/** Người được giao hoặc người báo xong việc khảo sát không tự trả lại, không tự hủy (Q4) */
function involvedInSurvey(ctx: Ctx, it: ActionItem): boolean {
  return it.sourceType === "survey" && ctx.user.role !== "admin" && (it.assigneeUserId === ctx.user.id || lastReporterId(ctx.db, it) === ctx.user.id);
}

/** Người báo xong không tự xác nhận việc của mình, trừ quản trị (Q4) */
function nextStatuses(ctx: Ctx, it: ActionItem): ActionStatus[] {
  const r = rights(ctx, it);
  if (!r.canUpdate) return [];
  const right: ActionRight = r.canManage ? "manage" : "update";
  const next = allowedTransitions(it.status, right, it.sourceType);
  if (!involvedInSurvey(ctx, it)) return next;
  if (it.status === "pending_confirm") return [];
  return next.filter((s) => s !== "cancelled");
}

function responseIdOf(db: Db, answerId: ID): ID | null {
  return db.surveyResponses.find((r) => r.answers.some((a) => a.id === answerId))?.id ?? null;
}

function sourceHref(ctx: Ctx, it: ActionItem): string | null {
  if (it.incidentId) return can(ctx.user, "incident.read") ? `/su-co/${it.incidentId}` : null;
  if (it.weeklyReportId) return can(ctx.user, "weekly_report.read") ? `/bao-cao-tuan/${it.weeklyReportId}` : null;
  if (it.surveyAnswerId && can(ctx.user, "survey.read")) return `/khao-sat/phan-hoi/${responseIdOf(ctx.db, it.surveyAnswerId)}`;
  return null;
}

function toRow(ctx: Ctx, it: ActionItem): ActionItemRow {
  const { db } = ctx;
  const r = rights(ctx, it);
  return {
    id: it.id, code: it.code, title: it.title, description: it.description, sourceType: it.sourceType, sourceLabel: ACTION_SOURCE_LABEL[it.sourceType], sourceHref: sourceHref(ctx, it),
    siteId: it.siteId, siteName: db.sites.find((s) => s.id === it.siteId)?.name ?? "", assigneeUserId: it.assigneeUserId, assigneeName: db.users.find((u) => u.id === it.assigneeUserId)?.displayName ?? "",
    dueDate: it.dueDate, status: it.status, overdue: isOverdue(it, toVnDate(ctx.now)), createdAt: it.createdAt, closedAt: it.closedAt, resolution: it.resolution, returnNote: it.returnNote,
    carriedWeeks: carriedWeeks(it.id, db.weeklyReports), ...r, next: nextStatuses(ctx, it),
    assignees: r.canManage && (it.status === "open" || it.status === "in_progress") ? assigneeOptions(db, it.siteId) : [],
  };
}

const ORDER: Record<ActionStatus, number> = { open: 0, in_progress: 0, pending_confirm: 0, done: 1, cancelled: 2 };

/** Việc trong phạm vi đang xem. Quá hạn trước, rồi việc còn mở theo hạn gần nhất, việc đã đóng mới nhất trước. */
export function listActionItems(ctx: Ctx, f: ActionItemFilter = {}): ActionItemRow[] {
  requirePerm(ctx, "action.read");
  const answerIds = f.surveyResponseId ? new Set(ctx.db.surveyResponses.find((r) => r.id === f.surveyResponseId)?.answers.map((a) => a.id)) : null;
  return ctx.db.actionItems
    .filter((it) => inScope(ctx.scope, siteTarget(ctx.db, it.siteId))
      && (!f.siteId || it.siteId === f.siteId) && (!f.sourceType || it.sourceType === f.sourceType) && (!f.statuses || f.statuses.includes(it.status))
      && (!f.incidentId || it.incidentId === f.incidentId) && (!f.weeklyReportId || it.weeklyReportId === f.weeklyReportId)
      && (!answerIds || (it.surveyAnswerId !== null && answerIds.has(it.surveyAnswerId))) && (!f.mine || it.assigneeUserId === ctx.user.id))
    .map((it) => toRow(ctx, it))
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || ORDER[a.status] - ORDER[b.status]
      || (ORDER[a.status] === 0 ? a.dueDate.localeCompare(b.dueDate) : (b.closedAt ?? "").localeCompare(a.closedAt ?? "")) || a.code.localeCompare(b.code));
}

/** Tài khoản nhận việc được của một mục tiêu: chỉ huy mục tiêu, quản lý chi nhánh của mục tiêu, quản trị (Q20) */
export function assigneeOptions(db: Db, siteId: ID): { value: ID; label: string }[] {
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) return [];
  const rank = (role: string) => ["site_commander", "branch_manager", "admin"].indexOf(role);
  return db.users
    .filter((u) => u.status === "active" && (u.role === "admin" || (u.role === "branch_manager" && u.scope.branchId === site.branchId) || (u.role === "site_commander" && u.scope.siteId === siteId)))
    .sort((a, b) => rank(a.role) - rank(b.role)).map((u) => ({ value: u.id, label: `${u.displayName} (${ROLE_LABEL[u.role]})` }));
}

export function defaultAssignee(db: Db, siteId: ID): ID {
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) throw new NotFoundError("Không tìm thấy mục tiêu.");
  return pickDefaultAssignee({ users: db.users, siteId, siteBranchId: site.branchId });
}

/**
 * Ghi một việc, KHÔNG kiểm quyền. Chỉ gọi từ hàm data đã kiểm quyền (nộp báo cáo tuần) hoặc từ trang KH đã kiểm token (khảo sát).
 * `userId` null = hệ thống/khách hàng.
 */
export function insertActionItem(db: Db, input: ActionItemLink & { title: string; description: string; assigneeUserId: ID; dueDate: ISODate; userId: ID | null }, now: Date): ActionItem {
  const max = db.actionItems.reduce((m, a) => Math.max(m, Number(a.code.slice(3))), 0);
  const it: ActionItem = {
    id: nextId("ai"), code: actionCode(max + 1), sourceType: input.sourceType, incidentId: input.incidentId ?? null, weeklyReportId: input.weeklyReportId ?? null, surveyAnswerId: input.surveyAnswerId ?? null,
    siteId: input.siteId, projectId: input.projectId !== undefined ? input.projectId : db.projectSites.find((p) => p.siteId === input.siteId && p.toDate === null)?.projectId ?? null,
    title: input.title, description: input.description, assigneeUserId: input.assigneeUserId, createdBy: input.userId, createdAt: toIsoVn(now), dueDate: input.dueDate,
    status: "open", startedAt: null, closedAt: null, closedBy: null, resolution: null, carriedFromId: null, reportedBy: null, reportedAt: null, returnNote: null,
  };
  db.actionItems.push(it);
  const assignee = db.users.find((u) => u.id === it.assigneeUserId)?.displayName ?? "";
  recordAudit(db, { userId: input.userId, action: "action_item.create", entityType: "action_item", entityId: it.id, summary: `Giao việc ${it.code} cho ${assignee}: ${it.title}`, before: null, after: { ...it } });
  return it;
}

/**
 * Mỗi sự cố có đúng một việc tự sinh (Q5). Gọi lại với cùng sự cố trả về việc đã có, không tạo thêm.
 * KHÔNG kiểm quyền: gọi ngay sau khi hàm đã kiểm quyền ghi sự cố (nộp tuần tra, báo sự cố trên web).
 */
export function ensureIncidentAction(db: Db, incident: Incident, userId: ID | null, now: Date): ActionItem {
  const existing = db.actionItems.find((a) => a.incidentId === incident.id);
  if (existing) return existing;
  return insertActionItem(db, {
    siteId: incident.siteId, projectId: incident.projectId, sourceType: "incident", incidentId: incident.id, title: `Khắc phục: ${incident.incidentType}`, description: incident.description,
    assigneeUserId: defaultAssignee(db, incident.siteId), dueDate: addDays(toVnDate(now), INCIDENT_DUE_DAYS[incident.severity]), userId,
  }, now);
}

/** Sự cố đi theo việc của nó: bắt đầu làm → Đang xử lý; mở lại việc của sự cố đã đóng → sự cố mở lại */
function syncIncident(ctx: Ctx, it: ActionItem): void {
  const incident = ctx.db.incidents.find((i) => i.id === it.incidentId);
  if (!incident) return;
  const reopen = incident.status === "resolved" && isActive(it);
  const begin = incident.status === "open" && (it.status === "in_progress" || it.status === "done");
  if (!reopen && !begin) return;
  const before = { status: incident.status, resolution: incident.resolution ?? null };
  incident.status = "in_progress";
  if (reopen) { delete incident.resolvedAt; delete incident.resolution; }
  recordAudit(ctx.db, {
    userId: ctx.user.id, action: reopen ? "incident.reopen" : "incident.start", entityType: "incident", entityId: incident.id,
    summary: reopen ? `Mở lại sự cố ${incidentCode(incident.id)} vì việc ${it.code} được mở lại` : `Bắt đầu xử lý sự cố ${incidentCode(incident.id)} (${it.code})`, before, after: { status: "in_progress" },
  });
}

function checkAssignee(ctx: Ctx, siteId: ID, v: { assigneeUserId: ID; dueDate: ISODate }): Record<string, string> | null {
  const today = toVnDate(ctx.now);
  const errors: Record<string, string> = {};
  if (!assigneeOptions(ctx.db, siteId).some((o) => o.value === v.assigneeUserId)) errors.assigneeUserId = "Người này không phụ trách mục tiêu";
  if (v.dueDate < today) errors.dueDate = `Hạn không được trước hôm nay (${formatDate(today)})`;
  return Object.keys(errors).length ? errors : null;
}

export function createActionItem(ctx: Ctx, raw: unknown, link: ActionItemLink): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "action.manage");
  assertSiteInScope(ctx, link.siteId);
  const parsed = actionItemSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const fieldErrors = checkAssignee(ctx, link.siteId, parsed.data);
  if (fieldErrors) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const it = insertActionItem(ctx.db, { ...link, ...parsed.data, userId: ctx.user.id }, ctx.now);
  return { ok: true, data: { id: it.id, code: it.code } };
}

function findItem(ctx: Ctx, id: ID): ActionItem {
  const it = ctx.db.actionItems.find((x) => x.id === id);
  if (!it) throw new NotFoundError("Không tìm thấy việc cần xử lý.");
  assertSiteInScope(ctx, it.siteId);
  return it;
}

export function setActionItemStatus(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.read");
  const it = findItem(ctx, id);
  if (!rights(ctx, it).canUpdate) throw new ForbiddenError();
  const reviewing = it.status === "pending_confirm";
  const parsed = reviewing ? actionReviewSchema.safeParse(raw) : actionStatusSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { status, resolution } = parsed.data;
  if (involvedInSurvey(ctx, it)) {
    if (status === "cancelled") return { ok: false, error: "Bạn được giao hoặc đã báo xong việc khảo sát này nên không tự hủy được. Nhờ quản trị hoặc quản lý khác hủy." };
    if (reviewing && status === "in_progress") return { ok: false, error: "Bạn được giao hoặc đã báo xong việc khảo sát này nên không tự trả lại được. Nhờ quản trị hoặc quản lý khác trả lại." };
  }
  if (reviewing && status === "done" && !nextStatuses(ctx, it).includes("done")) return { ok: false, error: "Người báo xong không tự xác nhận được. Nhờ quản trị hoặc quản lý khác xác nhận." };
  if (!nextStatuses(ctx, it).includes(status)) return { ok: false, error: `Không chuyển được từ "${ACTION_STATUS_LABEL[it.status]}" sang "${ACTION_STATUS_LABEL[status]}".` };
  const before = { status: it.status, resolution: it.resolution };
  const nowIso = toIsoVn(ctx.now);
  it.status = status;
  if (status === "pending_confirm") Object.assign(it, { resolution, reportedBy: ctx.user.id, reportedAt: nowIso, startedAt: it.startedAt ?? nowIso });
  else if (isActive(it)) Object.assign(it, { closedAt: null, closedBy: null, resolution: null, reportedBy: null, reportedAt: null, returnNote: reviewing ? resolution : null, startedAt: status === "in_progress" ? it.startedAt ?? nowIso : null });
  // Xác nhận giữ nguyên kết quả mà người xử lý đã ghi
  else if (reviewing && status === "done") Object.assign(it, { closedAt: nowIso, closedBy: ctx.user.id });
  else Object.assign(it, { closedAt: nowIso, closedBy: ctx.user.id, resolution, startedAt: it.startedAt ?? nowIso });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "action_item.status", entityType: "action_item", entityId: id, summary: `${it.code}: ${ACTION_STATUS_LABEL[before.status]} → ${ACTION_STATUS_LABEL[status]}`, before, after: { status: it.status, resolution: reviewing && status === "in_progress" ? resolution : it.resolution } });
  syncIncident(ctx, it);
  return { ok: true, data: undefined };
}

export function reassignActionItem(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.manage");
  const it = findItem(ctx, id);
  if (!isActive(it)) return { ok: false, error: "Việc đã đóng. Mở lại trước khi giao người khác." };
  if (it.status === "pending_confirm") return { ok: false, error: "Việc đang chờ xác nhận. Trả lại trước khi giao người khác." };
  const parsed = reassignSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const fieldErrors = checkAssignee(ctx, it.siteId, parsed.data);
  if (fieldErrors) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const before = { assigneeUserId: it.assigneeUserId, dueDate: it.dueDate };
  Object.assign(it, parsed.data);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "action_item.reassign", entityType: "action_item", entityId: id, summary: `${it.code}: giao ${ctx.db.users.find((u) => u.id === it.assigneeUserId)?.displayName}, hạn ${formatDate(it.dueDate)}`, before, after: { ...parsed.data } });
  return { ok: true, data: undefined };
}
