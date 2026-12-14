import {
  ACTION_SOURCE_LABEL, ACTION_STATUS_LABEL, actionCode, allowedTransitions, carriedWeeks, isActive, isOverdue, pickDefaultAssignee,
} from "@/lib/domain/action-item";
import { actionItemSchema, actionStatusSchema, reassignSchema } from "@/lib/domain/action-schema";
import { formatDate } from "@/lib/domain/format";
import { can, inScope, ROLE_LABEL } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ActionItem, ActionSource, ActionStatus, ID, ISODate, ISODateTime } from "@/lib/domain/types";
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
  createdAt: ISODateTime; closedAt: ISODateTime | null; resolution: string | null; carriedWeeks: number; canUpdate: boolean; canManage: boolean;
}
export interface ActionItemFilter { siteId?: ID; sourceType?: ActionSource; statuses?: ActionStatus[]; incidentId?: ID; weeklyReportId?: ID; surveyResponseId?: ID; mine?: boolean }
/** Nguồn của việc; mục tiêu luôn bắt buộc (ERD: action_item.site_id) */
export interface ActionItemLink { siteId: ID; sourceType: ActionSource; projectId?: ID | null; incidentId?: ID; weeklyReportId?: ID; surveyAnswerId?: ID }

function rights(ctx: Ctx, it: ActionItem): { canManage: boolean; canUpdate: boolean } {
  const canManage = can(ctx.user, "action.manage") && inScope(ctx.user.scope, siteTarget(ctx.db, it.siteId));
  return { canManage, canUpdate: canManage || (can(ctx.user, "action.update") && it.assigneeUserId === ctx.user.id) };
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
  return {
    id: it.id, code: it.code, title: it.title, description: it.description, sourceType: it.sourceType, sourceLabel: ACTION_SOURCE_LABEL[it.sourceType], sourceHref: sourceHref(ctx, it),
    siteId: it.siteId, siteName: db.sites.find((s) => s.id === it.siteId)?.name ?? "", assigneeUserId: it.assigneeUserId, assigneeName: db.users.find((u) => u.id === it.assigneeUserId)?.displayName ?? "",
    dueDate: it.dueDate, status: it.status, overdue: isOverdue(it, toVnDate(ctx.now)), createdAt: it.createdAt, closedAt: it.closedAt, resolution: it.resolution,
    carriedWeeks: carriedWeeks(it.id, db.weeklyReports), ...rights(ctx, it),
  };
}

const ORDER: Record<ActionStatus, number> = { open: 0, in_progress: 0, done: 1, cancelled: 2 };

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

/** Tài khoản nhận việc được của một mục tiêu: chỉ huy mục tiêu, quản lý chi nhánh (của mục tiêu hoặc của KH), quản trị */
export function assigneeOptions(db: Db, siteId: ID): { value: ID; label: string }[] {
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) return [];
  const branches = [site.branchId, db.customers.find((c) => c.id === site.customerId)?.branchId];
  const rank = (role: string) => ["site_commander", "branch_manager", "admin"].indexOf(role);
  return db.users
    .filter((u) => u.role === "admin" || (u.role === "branch_manager" && branches.includes(u.scope.branchId)) || (u.role === "site_commander" && u.scope.siteId === siteId))
    .sort((a, b) => rank(a.role) - rank(b.role)).map((u) => ({ value: u.id, label: `${u.displayName} (${ROLE_LABEL[u.role]})` }));
}

export function defaultAssignee(db: Db, siteId: ID): ID {
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) throw new NotFoundError("Không tìm thấy mục tiêu.");
  return pickDefaultAssignee({ users: db.users, siteId, siteBranchId: site.branchId, customerBranchId: db.customers.find((c) => c.id === site.customerId)?.branchId ?? site.branchId });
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
    status: "open", startedAt: null, closedAt: null, closedBy: null, resolution: null, carriedFromId: null,
  };
  db.actionItems.push(it);
  const assignee = db.users.find((u) => u.id === it.assigneeUserId)?.displayName ?? "";
  recordAudit(db, { userId: input.userId, action: "action_item.create", entityType: "action_item", entityId: it.id, summary: `Giao việc ${it.code} cho ${assignee}: ${it.title}`, before: null, after: { ...it } });
  return it;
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
  const r = rights(ctx, it);
  if (!r.canUpdate) throw new ForbiddenError();
  const parsed = actionStatusSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { status, resolution } = parsed.data;
  if (!allowedTransitions(it.status, r.canManage ? "manage" : "update").includes(status)) return { ok: false, error: `Không chuyển được từ "${ACTION_STATUS_LABEL[it.status]}" sang "${ACTION_STATUS_LABEL[status]}".` };
  const before = { status: it.status, resolution: it.resolution };
  const nowIso = toIsoVn(ctx.now);
  it.status = status;
  if (isActive(it)) Object.assign(it, { closedAt: null, closedBy: null, resolution: null, startedAt: status === "in_progress" ? it.startedAt ?? nowIso : null });
  else Object.assign(it, { closedAt: nowIso, closedBy: ctx.user.id, resolution, startedAt: it.startedAt ?? nowIso });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "action_item.status", entityType: "action_item", entityId: id, summary: `${it.code}: ${ACTION_STATUS_LABEL[before.status]} → ${ACTION_STATUS_LABEL[status]}`, before, after: { status: it.status, resolution: it.resolution } });
  return { ok: true, data: undefined };
}

export function reassignActionItem(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.manage");
  const it = findItem(ctx, id);
  if (!isActive(it)) return { ok: false, error: "Việc đã đóng. Mở lại trước khi giao người khác." };
  const parsed = reassignSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const fieldErrors = checkAssignee(ctx, it.siteId, parsed.data);
  if (fieldErrors) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const before = { assigneeUserId: it.assigneeUserId, dueDate: it.dueDate };
  Object.assign(it, parsed.data);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "action_item.reassign", entityType: "action_item", entityId: id, summary: `${it.code}: giao ${ctx.db.users.find((u) => u.id === it.assigneeUserId)?.displayName}, hạn ${formatDate(it.dueDate)}`, before, after: { ...parsed.data } });
  return { ok: true, data: undefined };
}
