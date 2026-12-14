import { randomBytes } from "node:crypto";
import { isActive } from "@/lib/domain/action-item";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { can, inScope } from "@/lib/domain/permissions";
import { dueSurveyPeriod, invitationState, overallPass, periodLabel, scheduleMatches } from "@/lib/domain/survey";
import { answerKey, publicSurveySchema, surveyScheduleSchema, surveyTemplateSchema, type PublicSurveyInput } from "@/lib/domain/survey-schema";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type {
  AccessLink, AuditEntry, ID, ISODateTime, OutboxMessage, Project, Scope, Site, SurveyAnswer, SurveyInvitation, SurveyQuestion, SurveyQuestionType, SurveySchedule, SurveyTemplate, SurveyTrigger,
} from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId, type Db } from "@/lib/mock/store";
import { defaultAssignee, insertActionItem, listActionItems, type ActionItemRow } from "./action-items";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { outboxFor, sendOutbox } from "./outbox";
import { customerTarget, projectTarget, siteTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type SurveyState = SurveyInvitation["status"] | "expired";
export interface InvitationRow { id: ID; customerName: string; projectName: string; contactName: string; contactEmail: string; scheduleName: string; periodLabel: string; sentAt: ISODateTime; expiresAt: ISODateTime; state: SurveyState; responseId: ID | null; pass: boolean | null; failed: number; openItems: number; message: OutboxMessage | null }
export interface SurveySummary { period: string; periods: string[]; sent: number; answered: number; passed: number; failed: number; openItems: number; rows: InvitationRow[]; sites: SiteResult[] }
/** Kết quả các câu hỏi riêng từng mục tiêu trong kỳ. Theo phạm vi của mục tiêu, không theo chi nhánh của dự án (R6). */
export interface SiteResult { siteId: ID; siteName: string; branchName: string; passed: number; failed: number; openItems: number; responses: { id: ID; contactName: string }[] }
export interface ScheduleRow { id: ID; name: string; templateName: string; triggerType: SurveyTrigger; dayOfMonth: number | null; scopeLabel: string; responseDays: number; active: boolean; recipients: number; lastSentAt: ISODateTime | null }
export interface ResponseDetail {
  id: ID; invitationId: ID; pass: boolean; submittedAt: ISODateTime; periodLabel: string; projectId: ID; projectName: string; customerId: ID; customerName: string; canOpenCustomer: boolean; contactName: string; generalComment: string;
  answers: { id: ID; question: string; questionType: SurveyQuestionType; siteName: string | null; pass: boolean | null; rating: number | null; comment: string }[];
  /** Số câu của các mục tiêu ngoài phạm vi người xem, không hiện nội dung */
  hiddenAnswers: number; items: ActionItemRow[]; activity: AuditEntry[]; userNames: Record<ID, string>;
}
export type PublicSurvey =
  | { state: "open"; projectName: string; contactName: string; period: string; expiresAt: ISODateTime; questions: SurveyQuestion[]; sites: { id: ID; name: string }[] }
  | { state: "answered"; projectName: string; submittedAt: ISODateTime };

const invalid = (error: Parameters<typeof fieldErrorsOf>[0]) => ({ ok: false as const, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(error) });
const projectOf = (db: Db, id: ID): Project => db.projects.find((p) => p.id === id)!;

/** Mục tiêu được hỏi: đang thuộc dự án; dự án đã kết thúc thì lấy các mục tiêu đóng ở ngày cuối */
function surveySites(db: Db, projectId: ID): Site[] {
  const links = db.projectSites.filter((p) => p.projectId === projectId);
  const open = links.filter((p) => p.toDate === null);
  const last = links.reduce((m, p) => ((p.toDate ?? "") > m ? p.toDate! : m), "");
  const ids = new Set((open.length ? open : links.filter((p) => p.toDate === last)).map((p) => p.siteId));
  return db.sites.filter((s) => ids.has(s.id)).sort((a, b) => a.code.localeCompare(b.code));
}

// ===== Gửi =====
function issueLink(db: Db, inv: Pick<SurveyInvitation, "id" | "projectId" | "customerContactId" | "periodLabel" | "expiresAt">, now: Date): AccessLink {
  const token = randomBytes(24).toString("base64url");
  const contact = db.contacts.find((c) => c.id === inv.customerContactId)!;
  const link: AccessLink = { id: nextId("al"), tokenHash: sha256Hex(token), purpose: "survey", customerContactId: contact.id, projectId: inv.projectId, siteId: null, reportDate: null, expiresAt: inv.expiresAt, revokedAt: null };
  db.accessLinks.push(link);
  sendOutbox(db, {
    kind: "survey_invitation", toName: contact.fullName, toAddress: contact.email, subject: `Mời đánh giá dịch vụ bảo vệ – ${projectOf(db, inv.projectId).name}`,
    body: `Kính gửi ${contact.fullName},\n\nMời Quý khách dành 2 phút đánh giá dịch vụ bảo vệ (${periodLabel(inv.periodLabel)}). Link có hiệu lực đến ${formatDate(inv.expiresAt)}.`,
    linkPath: `/s/${token}`, relatedType: "survey_invitation", relatedId: inv.id,
  }, now);
  return link;
}

/** Gửi các lời mời đã tới hạn, mỗi (lịch, dự án, người nhận, kỳ) một lần. Trả số lời mời vừa tạo. Hàm hệ thống, không kiểm quyền. */
export function runSurveySchedules(db: Db, now: Date): number {
  let sent = 0;
  for (const s of db.surveySchedules) for (const p of db.projects) {
    const period = dueSurveyPeriod(s, p, now);
    if (!period) continue;
    for (const c of db.contacts.filter((x) => x.customerId === p.customerId && x.receiveSurvey)) {
      if (db.surveyInvitations.some((i) => i.scheduleId === s.id && i.projectId === p.id && i.customerContactId === c.id && i.periodLabel === period)) continue;
      const base = { id: nextId("si"), projectId: p.id, customerContactId: c.id, periodLabel: period, expiresAt: toIsoVn(new Date(now.getTime() + s.responseDays * 86_400_000)) };
      const link = issueLink(db, base, now);
      db.surveyInvitations.push({ ...base, scheduleId: s.id, templateId: s.templateId, accessLinkId: link.id, sentAt: toIsoVn(now), status: "sent" });
      recordAudit(db, { userId: null, action: "survey.send", entityType: "survey_invitation", entityId: base.id, summary: `Gửi khảo sát ${periodLabel(period)} cho ${c.fullName}`, before: null, after: { scheduleId: s.id, projectId: p.id, period } });
      sent++;
    }
  }
  return sent;
}

/** Quản trị bấm "Chạy lịch gửi ngay" */
export function runSchedulesNow(ctx: Ctx): ActionResult<{ sent: number }> {
  requirePerm(ctx, "survey.manage");
  return { ok: true, data: { sent: runSurveySchedules(ctx.db, ctx.now) } };
}

// ===== Lời mời, tổng hợp =====
function findInvitation(ctx: Ctx, id: ID): SurveyInvitation {
  const i = ctx.db.surveyInvitations.find((x) => x.id === id);
  if (!i) throw new NotFoundError("Không tìm thấy lần gửi khảo sát.");
  if (!inScope(ctx.user.scope, projectTarget(ctx.db, i.projectId))) throw new ForbiddenError();
  return i;
}

export function listInvitations(ctx: Ctx, filter: { period?: string }): InvitationRow[] {
  requirePerm(ctx, "survey.read");
  const { db } = ctx;
  runSurveySchedules(db, ctx.now);
  return db.surveyInvitations.filter((i) => inScope(ctx.scope, projectTarget(db, i.projectId)) && (!filter.period || i.periodLabel === filter.period)).map((i) => {
    const p = projectOf(db, i.projectId);
    const c = db.contacts.find((x) => x.id === i.customerContactId)!;
    const r = db.surveyResponses.find((x) => x.invitationId === i.id);
    const answerIds = new Set(r?.answers.map((a) => a.id));
    return {
      id: i.id, customerName: db.customers.find((x) => x.id === p.customerId)!.name, projectName: p.name, contactName: c.fullName, contactEmail: c.email, scheduleName: db.surveySchedules.find((s) => s.id === i.scheduleId)?.name ?? "",
      periodLabel: periodLabel(i.periodLabel), sentAt: i.sentAt, expiresAt: i.expiresAt, state: invitationState(i, ctx.now), responseId: r?.id ?? null, pass: r?.overallPass ?? null, failed: r?.answers.filter((a) => a.pass === false).length ?? 0,
      openItems: db.actionItems.filter((a) => a.surveyAnswerId !== null && answerIds.has(a.surveyAnswerId) && isActive(a)).length,
      message: can(ctx.user, "survey.manage") ? outboxFor(db, "survey_invitation", i.id)[0] ?? null : null,
    };
  }).sort((a, b) => b.sentAt.localeCompare(a.sentAt) || a.projectName.localeCompare(b.projectName, "vi"));
}

/** Tổng hợp một kỳ; kỳ không có dữ liệu thì lấy kỳ mới nhất */
export function surveySummary(ctx: Ctx, filter: { period?: string }): SurveySummary {
  requirePerm(ctx, "survey.read");
  const { db, scope } = ctx;
  runSurveySchedules(db, ctx.now);
  const periods = [...new Set(db.surveyInvitations.filter((i) => invitationTouchesScope(db, i, scope)).map((i) => i.periodLabel))].sort().reverse();
  // "END" xếp sau các tháng
  periods.sort((a, b) => Number(a === "END") - Number(b === "END"));
  const period = filter.period && periods.includes(filter.period) ? filter.period : periods[0] ?? "";
  const rows = period ? listInvitations(ctx, { period }).filter((r) => r.state !== "revoked") : [];
  const sites = period ? siteResults(ctx, period) : [];
  const scoped = period ? db.surveyInvitations.filter((i) => i.periodLabel === period && i.status !== "revoked" && invitationTouchesScope(db, i, scope)) : [];
  let answered = 0, passed = 0, failed = 0;
  const visibleAnsIds = new Set<ID>();
  for (const inv of scoped) {
    const res = db.surveyResponses.find((r) => r.invitationId === inv.id);
    if (!res) continue;
    answered++;
    const vis = visibleAnswersFor(db, res, scope);
    if (overallPass(vis)) passed++; else failed++;
    for (const a of vis) visibleAnsIds.add(a.id);
  }
  const openItems = db.actionItems.filter((a) => a.surveyAnswerId !== null && visibleAnsIds.has(a.surveyAnswerId) && isActive(a) && inScope(scope, siteTarget(db, a.siteId))).length;
  return { period, periods, sent: scoped.length, answered, passed, failed, openItems, rows, sites };
}

function visibleAnswersFor(db: Db, r: { answers: SurveyAnswer[] }, scope: Scope): SurveyAnswer[] {
  const ids = new Set(sitesInScope(db, scope).map((s) => s.id));
  return r.answers.filter((a) => a.siteId === null || ids.has(a.siteId));
}

function hasScopedSite(db: Db, projectId: ID, scope: Scope): boolean {
  const ids = new Set(sitesInScope(db, scope).map((s) => s.id));
  return surveySites(db, projectId).some((s) => ids.has(s.id));
}

function hasScopedActionItem(db: Db, r: { answers: SurveyAnswer[] }, scope: Scope): boolean {
  const ansIds = new Set(r.answers.map((a) => a.id));
  return db.actionItems.some((a) => a.surveyAnswerId !== null && ansIds.has(a.surveyAnswerId) && inScope(scope, siteTarget(db, a.siteId)));
}

function invitationTouchesScope(db: Db, inv: SurveyInvitation, scope: Scope): boolean {
  if (inScope(scope, projectTarget(db, inv.projectId)) || siteAnswered(db, inv.id, scope) || hasScopedSite(db, inv.projectId, scope)) return true;
  const r = db.surveyResponses.find((x) => x.invitationId === inv.id);
  return r ? hasScopedActionItem(db, r, scope) : false;
}

/** Lời mời đã được trả lời cho ít nhất một mục tiêu trong phạm vi */
function siteAnswered(db: Db, invitationId: ID, scope: Scope): boolean {
  const ids = new Set(sitesInScope(db, scope).map((s) => s.id));
  return db.surveyResponses.some((r) => r.invitationId === invitationId && r.answers.some((a) => a.siteId !== null && ids.has(a.siteId)));
}

function siteResults({ db, scope }: Ctx, period: string): SiteResult[] {
  const invitations = new Map(db.surveyInvitations.filter((i) => i.periodLabel === period && i.status !== "revoked").map((i) => [i.id, i]));
  const responses = db.surveyResponses.filter((r) => invitations.has(r.invitationId));
  const answers = responses.flatMap((r) => r.answers);
  return sitesInScope(db, scope).flatMap((s) => {
    const own = answers.filter((a) => a.siteId === s.id && a.pass !== null);
    if (own.length === 0) return [];
    const ids = new Set(own.map((a) => a.id));
    return [{
      siteId: s.id, siteName: s.name, branchName: db.branches.find((b) => b.id === s.branchId)!.name, passed: own.filter((a) => a.pass).length, failed: own.filter((a) => a.pass === false).length,
      openItems: db.actionItems.filter((a) => a.surveyAnswerId !== null && ids.has(a.surveyAnswerId) && isActive(a)).length,
      responses: responses.filter((r) => r.answers.some((a) => a.siteId === s.id)).map((r) => ({ id: r.id, contactName: db.contacts.find((c) => c.id === invitations.get(r.invitationId)!.customerContactId)!.fullName })),
    }];
  }).sort((a, b) => b.failed - a.failed || a.siteName.localeCompare(b.siteName, "vi"));
}

export function revokeInvitation(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "survey.manage");
  const i = findInvitation(ctx, id);
  if (i.status === "answered") return { ok: false, error: "Khách hàng đã trả lời, không thu hồi được." };
  const link = ctx.db.accessLinks.find((l) => l.id === i.accessLinkId)!;
  link.revokedAt ??= toIsoVn(ctx.now);
  const before = { status: i.status };
  i.status = "revoked";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "survey.revoke", entityType: "survey_invitation", entityId: id, summary: "Thu hồi link khảo sát", before, after: { status: "revoked" } });
  return { ok: true, data: undefined };
}

/** Gửi lại: hủy link cũ, cấp link mới với hạn trả lời tính lại từ bây giờ */
export function resendInvitation(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "survey.manage");
  const i = findInvitation(ctx, id);
  if (i.status === "answered") return { ok: false, error: "Khách hàng đã trả lời, không gửi lại." };
  const { db } = ctx;
  const days = db.surveySchedules.find((s) => s.id === i.scheduleId)?.responseDays ?? 14;
  const old = db.accessLinks.find((l) => l.id === i.accessLinkId)!;
  old.revokedAt ??= toIsoVn(ctx.now);
  const before = { expiresAt: i.expiresAt, status: i.status };
  Object.assign(i, { status: "sent", sentAt: toIsoVn(ctx.now), expiresAt: toIsoVn(new Date(ctx.now.getTime() + days * 86_400_000)) });
  i.accessLinkId = issueLink(db, i, ctx.now).id;
  recordAudit(db, { userId: ctx.user.id, action: "survey.resend", entityType: "survey_invitation", entityId: id, summary: "Gửi lại khảo sát với link mới", before, after: { expiresAt: i.expiresAt } });
  return { ok: true, data: undefined };
}

export function getResponse(ctx: Ctx, id: ID): ResponseDetail {
  requirePerm(ctx, "survey.read");
  const { db } = ctx;
  const r = db.surveyResponses.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy phản hồi khảo sát.");
  const i = db.surveyInvitations.find((x) => x.id === r.invitationId)!;
  // Mở được khi dự án trong phạm vi, hoặc có mục tiêu / việc trong phạm vi. Chỉ thấy câu của mục tiêu mình và câu chung của dự án.
  if (!inScope(ctx.user.scope, projectTarget(db, i.projectId)) && !siteAnswered(db, i.id, ctx.user.scope) && !hasScopedActionItem(db, r, ctx.user.scope)) throw new ForbiddenError();
  const visible = visibleAnswersFor(db, r, ctx.user.scope);
  const p = projectOf(db, i.projectId);
  const questions = new Map(db.surveyTemplates.find((t) => t.id === i.templateId)!.questions.map((q) => [q.id, q]));
  return {
    id, invitationId: i.id, pass: overallPass(visible), submittedAt: r.submittedAt, periodLabel: periodLabel(i.periodLabel), projectId: p.id, projectName: p.name, customerId: p.customerId, customerName: db.customers.find((c) => c.id === p.customerId)!.name,
    canOpenCustomer: can(ctx.user, "site.read") && inScope(ctx.user.scope, customerTarget(db, p.customerId)),
    contactName: db.contacts.find((c) => c.id === i.customerContactId)!.fullName, generalComment: r.generalComment,
    hiddenAnswers: r.answers.length - visible.length,
    answers: visible.map((a) => ({ id: a.id, question: questions.get(a.questionId)!.content, questionType: questions.get(a.questionId)!.questionType, siteName: a.siteId ? db.sites.find((s) => s.id === a.siteId)!.name : null, pass: a.pass, rating: a.rating, comment: a.comment })),
    // Việc vẫn lọc theo quyền của người xem
    items: can(ctx.user, "action.read") ? listActionItems(ctx, { surveyResponseId: id }) : [], activity: auditFor(db, "survey_invitation", i.id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])),
  };
}

// ===== Lịch gửi =====
export function listSchedules(ctx: Ctx): ScheduleRow[] {
  requirePerm(ctx, "survey.manage");
  const { db } = ctx;
  runSurveySchedules(db, ctx.now);
  return db.surveySchedules.map((s) => {
    const customers = new Set(db.projects.filter((p) => p.status !== "ended" && scheduleMatches(s, p)).map((p) => p.customerId));
    return {
      id: s.id, name: s.name, templateName: db.surveyTemplates.find((t) => t.id === s.templateId)?.name ?? "", triggerType: s.triggerType, dayOfMonth: s.dayOfMonth, responseDays: s.responseDays, active: s.active,
      scopeLabel: s.scope === "all" ? "Mọi dự án" : s.scope === "customer" ? db.customers.find((c) => c.id === s.customerId)?.name ?? "" : db.projects.find((p) => p.id === s.projectId)?.name ?? "",
      recipients: db.contacts.filter((c) => c.receiveSurvey && customers.has(c.customerId)).length, lastSentAt: db.surveyInvitations.filter((i) => i.scheduleId === s.id).map((i) => i.sentAt).sort().at(-1) ?? null,
    };
  });
}

export function scheduleOptions(ctx: Ctx): { templates: { value: ID; label: string }[]; customers: { value: ID; label: string }[]; projects: { value: ID; label: string }[] } {
  requirePerm(ctx, "survey.manage");
  const { db } = ctx;
  return {
    templates: db.surveyTemplates.filter((t) => t.active).map((t) => ({ value: t.id, label: t.name })), customers: db.customers.filter((c) => c.status === "active").map((c) => ({ value: c.id, label: c.name })),
    projects: db.projects.filter((p) => p.status !== "ended").map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
  };
}

export function createSchedule(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; sent: number }> {
  requirePerm(ctx, "survey.manage");
  const parsed = surveyScheduleSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { db } = ctx;
  if (!db.surveyTemplates.some((t) => t.id === v.templateId && t.active)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { templateId: "Chọn mẫu đang dùng" } };
  // Bỏ giá trị của nhánh không chọn để dữ liệu không mâu thuẫn
  const s: SurveySchedule = { ...v, id: nextId("ss"), dayOfMonth: v.triggerType === "periodic" ? v.dayOfMonth : null, customerId: v.scope === "customer" ? v.customerId : null, projectId: v.scope === "project" ? v.projectId : null, active: true, createdAt: toIsoVn(ctx.now), createdBy: ctx.user.id };
  db.surveySchedules.push(s);
  recordAudit(db, { userId: ctx.user.id, action: "survey_schedule.create", entityType: "survey_schedule", entityId: s.id, summary: `Tạo lịch gửi ${s.name}`, before: null, after: s });
  return { ok: true, data: { id: s.id, sent: runSurveySchedules(db, ctx.now) } };
}

export function setScheduleActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
  requirePerm(ctx, "survey.manage");
  const s = ctx.db.surveySchedules.find((x) => x.id === id);
  if (!s) throw new NotFoundError("Không tìm thấy lịch gửi.");
  const before = { active: s.active };
  s.active = active;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "survey_schedule.toggle", entityType: "survey_schedule", entityId: id, summary: `${active ? "Bật" : "Tắt"} lịch gửi ${s.name}`, before, after: { active } });
  return { ok: true, data: undefined };
}

// ===== Mẫu =====
export function listTemplates(ctx: Ctx): SurveyTemplate[] {
  requirePerm(ctx, "survey.manage");
  return [...ctx.db.surveyTemplates].sort((a, b) => Number(b.active) - Number(a.active) || b.createdAt.localeCompare(a.createdAt));
}

export function getTemplate(ctx: Ctx, id: ID): SurveyTemplate {
  requirePerm(ctx, "survey.manage");
  const t = ctx.db.surveyTemplates.find((x) => x.id === id);
  if (!t) throw new NotFoundError("Không tìm thấy mẫu khảo sát.");
  return t;
}

/** id null = mẫu mới. Mẫu đã có lời mời → phiên bản mới, lịch đang dùng bản cũ chuyển sang bản mới (Q28) */
export function saveTemplate(ctx: Ctx, id: ID | null, raw: unknown): ActionResult<{ id: ID; version: number }> {
  requirePerm(ctx, "survey.manage");
  const current = id === null ? null : getTemplate(ctx, id);
  if (current && !current.active) return { ok: false, error: "Phiên bản cũ chỉ để xem." };
  const parsed = surveyTemplateSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { db } = ctx;
  const questions: SurveyQuestion[] = parsed.data.questions.map((q, k) => ({ id: nextId("sq"), seq: k + 1, ...q }));
  const before = current && { name: current.name, version: current.version, questions: current.questions };
  let target = current;
  if (!current || db.surveyInvitations.some((i) => i.templateId === current.id)) {
    target = { id: nextId("st"), name: parsed.data.name, version: (current?.version ?? 0) + 1, active: true, questions, createdAt: toIsoVn(ctx.now) };
    db.surveyTemplates.push(target);
    if (current) { current.active = false; for (const s of db.surveySchedules) if (s.templateId === current.id) s.templateId = target.id; }
  } else Object.assign(current, { name: parsed.data.name, questions });
  recordAudit(db, { userId: ctx.user.id, action: current ? "survey_template.update" : "survey_template.create", entityType: "survey_template", entityId: target!.id, summary: `Lưu mẫu ${target!.name} phiên bản ${target!.version}`, before, after: { name: target!.name, version: target!.version, questions } });
  return { ok: true, data: { id: target!.id, version: target!.version } };
}

// ===== Trang của khách hàng (không đăng nhập, quyền nằm ở token) =====
function resolveSurveyToken(db: Db, token: string, now: Date): SurveyInvitation | null {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  const hash = sha256Hex(token);
  const link = db.accessLinks.find((l) => l.tokenHash === hash);
  if (!link || link.purpose !== "survey" || link.revokedAt || Date.parse(link.expiresAt) <= now.getTime()) return null;
  return db.surveyInvitations.find((i) => i.accessLinkId === link.id && i.status !== "revoked") ?? null;
}

export function getPublicSurvey(db: Db, token: string, now: Date): PublicSurvey | null {
  const i = resolveSurveyToken(db, token, now);
  if (!i) return null;
  const projectName = projectOf(db, i.projectId).name;
  if (i.status === "answered") return { state: "answered", projectName, submittedAt: db.surveyResponses.find((r) => r.invitationId === i.id)!.submittedAt };
  return {
    state: "open", projectName, contactName: db.contacts.find((c) => c.id === i.customerContactId)!.fullName, period: periodLabel(i.periodLabel), expiresAt: i.expiresAt,
    questions: db.surveyTemplates.find((t) => t.id === i.templateId)!.questions, sites: surveySites(db, i.projectId).map((s) => ({ id: s.id, name: s.name })),
  };
}

export function submitPublicSurvey(db: Db, token: string, raw: unknown, now: Date): ActionResult<{ pass: boolean }> {
  const i = resolveSurveyToken(db, token, now);
  if (!i) return { ok: false, error: "Link không còn hiệu lực." };
  if (i.status === "answered") return { ok: false, error: "Khảo sát này đã được trả lời." };
  const { questions } = db.surveyTemplates.find((t) => t.id === i.templateId)!;
  const sites = surveySites(db, i.projectId);
  const parsed = publicSurveySchema(questions, sites.map((s) => s.id)).safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const v: PublicSurveyInput = parsed.data;
  const responseId = nextId("sr");
  const answers: SurveyAnswer[] = questions.flatMap((q) => (q.perSite ? sites.map((s) => s.id) : [null]).flatMap((siteId) => {
    const a = v.answers[answerKey(q.id, siteId)];
    if (!a || a.value === "") return [];
    return [{ id: nextId("sa"), responseId, questionId: q.id, siteId, pass: q.questionType === "pass_fail" ? a.value === "pass" : null, rating: q.questionType === "rating" ? Number(a.value) : null, comment: q.questionType === "text" ? a.value : a.comment }];
  }));
  const pass = overallPass(answers);
  db.surveyResponses.push({ id: responseId, invitationId: i.id, submittedAt: toIsoVn(now), overallPass: pass, generalComment: v.generalComment, answers });
  i.status = "answered";
  recordAudit(db, { userId: null, action: "survey.answer", entityType: "survey_invitation", entityId: i.id, summary: `Khách hàng trả lời khảo sát: ${pass ? "Đạt" : "Không đạt"}`, before: { status: "sent" }, after: { responseId, pass } });
  for (const a of answers.filter((x) => x.pass === false)) {
    const siteId = a.siteId ?? sites[0]!.id;
    insertActionItem(db, {
      siteId, projectId: i.projectId, sourceType: "survey", surveyAnswerId: a.id, title: `Khắc phục${a.siteId ? "" : " (toàn dự án)"}: ${questions.find((q) => q.id === a.questionId)!.content}`.slice(0, 200),
      description: a.comment, assigneeUserId: defaultAssignee(db, siteId), dueDate: addDays(toVnDate(now), 7), userId: null,
    }, now);
  }
  return { ok: true, data: { pass } };
}

/** Câu hiện trên trang KH sau khi trả lời */
export const answeredMessage = (submittedAt: ISODateTime) => `Khảo sát đã được trả lời lúc ${formatDateTime(submittedAt)}.`;
