import { carriedWeeks, isActive, reportDoneStatus } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";
import { incidentCode } from "@/lib/domain/incident";
import { computeSlotStatus, summarizeStatuses } from "@/lib/domain/patrol";
import { can, inScope } from "@/lib/domain/permissions";
import { addDays, isRealDate, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type {
  AuditEntry, ID, Incident, ISODate, ISODateTime, WeeklyBacklogEntry, WeeklyItemType, WeeklyReport, WeeklyReportTemplate, WeeklySummary, WeeklyTemplateItem,
} from "@/lib/domain/types";
import { lateDays, WEEKLY_DUE_HOUR, WEEKLY_LOOKBACK, weekEnd, weekLabel, weeklyState, type WeeklyState } from "@/lib/domain/weekly-report";
import { weeklyDraftSchema, weeklyReviewSchema, weeklySubmitSchema, weeklyTemplateSchema, type WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { ensureSlotsFor, nextId, type Db } from "@/lib/mock/store";
import { defaultAssignee, insertActionItem, listActionItems, setActionItemStatus, type ActionItemRow } from "./action-items";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { guardSiteId } from "./guard";
import { assertSiteInScope, requirePerm } from "./guards";
import { outboxFor, sendOutbox } from "./outbox";
import { submissionIndex } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";
import { firstWeek, owedWeeks, projectInWeek, reportOf } from "./weekly-due";

export interface WeeklyRow { siteId: ID; siteName: string; commanderName: string; reportId: ID | null; state: WeeklyState; submittedAt: ISODateTime | null; lateDays: number; backlog: number; remindedAt: ISODateTime | null }
export interface WeeklyFormData {
  weekStart: ISODate; label: string; siteName: string; state: WeeklyState; editable: boolean; reportId: ID | null; items: WeeklyTemplateItem[]; values: WeeklyFormInput;
  backlog: { item: ActionItemRow; canClose: boolean }[]; summary: WeeklySummary; returnedNote: string | null; today: ISODate;
}
export interface WeeklyReportDetail {
  id: ID; weekStart: ISODate; label: string; siteId: ID; siteName: string; commanderName: string; state: WeeklyState; submittedAt: ISODateTime | null; lateDays: number;
  answers: { id: ID; content: string; itemType: WeeklyItemType; value: string; note: string }[]; templateVersion: number; summary: WeeklySummary | null;
  /** Sự cố xảy ra trong tuần; null khi người xem không có quyền xem sự cố */
  incidents: { id: ID; code: string; incidentType: string; occurredAt: ISODateTime; severity: Incident["severity"]; status: Incident["status"] }[] | null;
  backlog: { id: ID; code: string; title: string; decision: WeeklyBacklogEntry["decision"]; note: string; carriedWeeks: number; pending: boolean; outcome: string }[]; newItems: ActionItemRow[]; recommendation: string;
  reviewNote: string | null; reviewerName: string | null; reviewedAt: ISODateTime | null; returned: boolean; activity: AuditEntry[]; userNames: Record<ID, string>; can: { review: boolean };
}

const commanderOf = (db: Db, siteId: ID) => db.assignments.find((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === "commander")?.employeeId ?? null;
const employeeName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "Chưa có chỉ huy";
const inWeek = (iso: ISODateTime | null, weekStart: ISODate) => { const d = iso ? toVnDate(new Date(iso)) : ""; return d >= weekStart && d <= weekEnd(weekStart); };

export function computeWeeklySummary(db: Db, siteId: ID, weekStart: ISODate, now: Date): WeeklySummary {
  const to = weekEnd(weekStart);
  const today = toVnDate(now);
  for (let d = weekStart; d <= to && d <= today; d = addDays(d, 1)) ensureSlotsFor(d, db);
  const subs = submissionIndex(db);
  const s = summarizeStatuses(db.slots.filter((x) => x.siteId === siteId && x.slotDate >= weekStart && x.slotDate <= to).map((x) => computeSlotStatus(x, subs.get(x.id), now)));
  const items = db.actionItems.filter((a) => a.siteId === siteId);
  return {
    compliancePct: s.compliancePct, slotTotal: s.total, missed: s.missed, unsafe: s.unsafe, incidents: db.incidents.filter((i) => i.siteId === siteId && inWeek(i.occurredAt, weekStart)).length,
    actionsOpened: items.filter((a) => inWeek(a.createdAt, weekStart)).length, actionsClosed: items.filter((a) => a.status === "done" && inWeek(a.closedAt, weekStart)).length,
  };
}

/** Nhắc nộp mọi tuần quá hạn chưa nộp: một thư cho mỗi (mục tiêu, tuần), tạo ở lần đọc đầu tiên sau hạn (Q2). Báo cáo bị trả lại không nhắc. */
export function ensureWeeklyReminders(db: Db, now: Date): void {
  for (const site of db.sites) for (const { weekStart: w, state } of owedWeeks(db, site.id, now)) {
    if (state !== "overdue") continue;
    const relatedId = `${site.id}:${w}`;
    const commander = db.employees.find((e) => e.id === commanderOf(db, site.id));
    if (!commander || outboxFor(db, "weekly_report", relatedId).length > 0) continue;
    sendOutbox(db, {
      kind: "weekly_report_reminder", toName: commander.fullName, toAddress: `${commander.code.toLowerCase()}@example.com`, subject: `Nhắc nộp báo cáo tuần ${weekLabel(w)} – ${site.name}`,
      body: `Chào ${commander.fullName},\n\nBáo cáo tuần ${weekLabel(w)} của ${site.name} đã quá hạn từ ${WEEKLY_DUE_HOUR} ${formatDate(addDays(w, 7))}. Mở app, vào Hôm nay, mục Việc cần làm để nộp.`,
      linkPath: `/m/bao-cao-tuan/${w}`, relatedType: "weekly_report", relatedId,
    }, now);
  }
}

/** Việc còn mở sau khi báo cáo tuần (chờ xác nhận hoặc đã bị trả lại/mở lại): vẫn là tồn đọng (Q4) */
const stillActive = (db: Db, actionItemId: ID) => {
  const it = db.actionItems.find((a) => a.id === actionItemId);
  return Boolean(it && isActive(it));
};

/** Các tuần chọn được trên web: tuần này và tối đa 12 tuần trước, không trước tuần đầu tiên dùng hệ thống */
export function weekOptions(ctx: Ctx): ISODate[] {
  const current = weekStartOf(toVnDate(ctx.now));
  const start = firstWeek(ctx.db);
  return Array.from({ length: WEEKLY_LOOKBACK + 1 }, (_, n) => addDays(current, -7 * n)).filter((w, n) => n <= 1 || (start !== null && w >= start));
}

export function listWeeklyReports(ctx: Ctx, filter: { weekStart: ISODate }): WeeklyRow[] {
  requirePerm(ctx, "weekly_report.read");
  const { db } = ctx;
  ensureWeeklyReminders(db, ctx.now);
  return sitesInScope(db, ctx.scope).filter((s) => projectInWeek(db, s.id, filter.weekStart)).map((s) => {
    const r = reportOf(db, s.id, filter.weekStart);
    return {
      siteId: s.id, siteName: s.name, commanderName: employeeName(db, r?.commanderId ?? commanderOf(db, s.id)), reportId: r?.id ?? null, state: weeklyState(r, filter.weekStart, ctx.now),
      submittedAt: r?.submittedAt ?? null, lateDays: r?.firstSubmittedAt ? lateDays(r.firstSubmittedAt, filter.weekStart) : 0,
      backlog: r && r.status !== "draft" ? r.backlog.filter((b) => b.decision === "carry" || stillActive(db, b.actionItemId)).length : db.actionItems.filter((a) => a.siteId === s.id && isActive(a)).length,
      remindedAt: outboxFor(db, "weekly_report", `${s.id}:${filter.weekStart}`)[0]?.createdAt ?? null,
    };
  });
}

/** Thư nhắc của một tuần trong phạm vi xem (web) */
export function weeklyReminders(ctx: Ctx, weekStart: ISODate) {
  requirePerm(ctx, "weekly_report.review");
  return sitesInScope(ctx.db, ctx.scope).flatMap((s) => outboxFor(ctx.db, "weekly_report", `${s.id}:${weekStart}`));
}

// ===== App chỉ huy =====
export function commanderWeeks(ctx: Ctx): { weekStart: ISODate; label: string; state: WeeklyState; submittedAt: ISODateTime | null }[] {
  requirePerm(ctx, "weekly_report.submit");
  const siteId = guardSiteId(ctx);
  const current = weekStartOf(toVnDate(ctx.now));
  // Tuần này, mọi tuần còn nợ, và báo cáo đã nộp của 4 tuần gần nhất
  const owed = new Set(owedWeeks(ctx.db, siteId, ctx.now).map((w) => w.weekStart));
  return Array.from({ length: WEEKLY_LOOKBACK + 1 }, (_, n) => addDays(current, -7 * n)).flatMap((w, n) => {
    const r = reportOf(ctx.db, siteId, w);
    return n === 0 || owed.has(w) || (n <= 4 && r) ? [{ weekStart: w, label: weekLabel(w), state: weeklyState(r, w, ctx.now), submittedAt: r?.submittedAt ?? null }] : [];
  });
}

function activeTemplate(db: Db): WeeklyReportTemplate {
  const t = db.weeklyTemplates.find((x) => x.active);
  if (!t) throw new NotFoundError("Chưa có mẫu báo cáo tuần đang dùng.");
  return t;
}

/** Nháp hoặc báo cáo bị trả lại đã có nội dung thì giữ mẫu của nó, để câu trả lời không biến mất khi quản trị đổi mẫu giữa chừng (Q28) */
function templateFor(db: Db, r: WeeklyReport | null): WeeklyReportTemplate {
  const own = r ? db.weeklyTemplates.find((t) => t.id === r.templateId) : undefined;
  const started = r && (r.answers.some((a) => a.value !== "" || a.note !== "") || r.backlog.length > 0 || r.newItems.length > 0 || r.recommendation !== "");
  return own && (r!.status !== "draft" || started) ? own : activeTemplate(db);
}

/** Tuần hợp lệ của app: ngày thứ Hai, không sau tuần này */
function assertWeek(ctx: Ctx, weekStart: ISODate): void {
  if (!isRealDate(weekStart) || weekStartOf(weekStart) !== weekStart || weekStart > toVnDate(ctx.now)) throw new NotFoundError("Không tìm thấy tuần báo cáo.");
}

/** Tồn đọng = mọi việc còn mở của mục tiêu, trừ việc do chính báo cáo này sinh ra (khi sửa lại sau trả về) */
function backlogItems(ctx: Ctx, siteId: ID, reportId: ID | null): ActionItemRow[] {
  return listActionItems(ctx, { siteId, statuses: ["open", "in_progress", "pending_confirm"] }).filter((i) => reportId === null || ctx.db.actionItems.find((a) => a.id === i.id)!.weeklyReportId !== reportId);
}

export function getWeeklyForm(ctx: Ctx, weekStart: ISODate): WeeklyFormData {
  requirePerm(ctx, "weekly_report.submit");
  const siteId = guardSiteId(ctx);
  assertWeek(ctx, weekStart);
  const { db } = ctx;
  ensureWeeklyReminders(db, ctx.now);
  const r = reportOf(db, siteId, weekStart);
  const state = weeklyState(r, weekStart, ctx.now);
  const draft = !r || r.status === "draft";
  const template = templateFor(db, r);
  const backlog = draft ? backlogItems(ctx, siteId, r?.id ?? null) : [];
  return {
    weekStart, label: weekLabel(weekStart), siteName: db.sites.find((s) => s.id === siteId)!.name, state, editable: draft && state !== "not_open", reportId: r?.id ?? null, items: template.items,
    values: {
      answers: Object.fromEntries(template.items.map((i) => { const a = r?.answers.find((x) => x.itemId === i.id); return [i.id, { value: a?.value ?? "", note: a?.note ?? "" }]; })),
      backlog: backlog.map((b) => {
        if (b.status === "pending_confirm") return { actionItemId: b.id, decision: "carry" as const, note: "Đã báo xong, chờ quản lý xác nhận" };
        const e = r?.backlog.find((x) => x.actionItemId === b.id); return { actionItemId: b.id, decision: e?.decision ?? "", note: e?.note ?? "" }; }),
      newItems: r?.newItems.map((n) => ({ ...n })) ?? [], recommendation: r?.recommendation ?? "",
    },
    backlog: backlog.map((item) => ({ item, canClose: item.assigneeUserId === ctx.user.id && item.status !== "pending_confirm" })),
    summary: (draft ? null : r.summary) ?? computeWeeklySummary(db, siteId, weekStart, ctx.now), returnedNote: r?.status === "draft" && r.returnedAt ? r.reviewNote : null, today: toVnDate(ctx.now),
  };
}

function openReport(ctx: Ctx, weekStart: ISODate): { siteId: ID; report: WeeklyReport | null; error: ActionResult | null } {
  requirePerm(ctx, "weekly_report.submit");
  const siteId = guardSiteId(ctx);
  assertWeek(ctx, weekStart);
  const report = reportOf(ctx.db, siteId, weekStart);
  if (report && report.status !== "draft") return { siteId, report, error: { ok: false, error: "Báo cáo tuần này đã nộp." } };
  if (weeklyState(report, weekStart, ctx.now) === "not_open") return { siteId, report, error: { ok: false, error: "Chưa tới ngày mở báo cáo tuần này (từ thứ Sáu)." } };
  return { siteId, report, error: null };
}

function upsert(ctx: Ctx, siteId: ID, weekStart: ISODate, existing: WeeklyReport | null): WeeklyReport {
  if (existing) return existing;
  const r: WeeklyReport = {
    id: nextId("wr"), siteId, projectId: projectInWeek(ctx.db, siteId, weekStart)?.projectId ?? "", templateId: "", commanderId: ctx.user.employeeId!, weekStart, status: "draft", answers: [], backlog: [], newItems: [],
    recommendation: "", summary: null, firstSubmittedAt: null, submittedAt: null, submittedBy: null, reviewedAt: null, reviewedBy: null, reviewNote: null, returnedAt: null,
  };
  ctx.db.weeklyReports.push(r);
  return r;
}

function writeContent(r: WeeklyReport, template: WeeklyReportTemplate, v: WeeklyFormInput, stillOpen: Set<ID>): void {
  // Việc đã đóng ở lần nộp trước (báo cáo bị trả lại) vẫn giữ trong bản chụp tồn đọng
  const closedBefore = r.backlog.filter((b) => b.decision === "done" && !stillOpen.has(b.actionItemId));
  const entries = v.backlog.flatMap((b) => (b.decision !== "" && stillOpen.has(b.actionItemId) ? [{ actionItemId: b.actionItemId, decision: b.decision, note: b.note }] : []));
  Object.assign(r, {
    templateId: template.id, answers: template.items.map((i) => ({ itemId: i.id, value: v.answers[i.id]?.value ?? "", note: v.answers[i.id]?.note ?? "" })),
    backlog: [...closedBefore, ...entries], newItems: v.newItems, recommendation: v.recommendation,
  });
}

export function saveWeeklyDraft(ctx: Ctx, weekStart: ISODate, raw: unknown): ActionResult {
  const { siteId, report, error } = openReport(ctx, weekStart);
  if (error) return error;
  const parsed = weeklyDraftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const open = new Set(backlogItems(ctx, siteId, report?.id ?? null).map((b) => b.id));
  const r = upsert(ctx, siteId, weekStart, report);
  writeContent(r, templateFor(ctx.db, r), parsed.data, open);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "weekly_report.draft", entityType: "weekly_report", entityId: r.id, summary: `Lưu nháp báo cáo tuần ${weekLabel(weekStart)}`, before: null, after: null });
  return { ok: true, data: undefined };
}

export function submitWeeklyReport(ctx: Ctx, weekStart: ISODate, raw: unknown): ActionResult<{ id: ID }> {
  const { siteId, report, error } = openReport(ctx, weekStart);
  if (error) return error as ActionResult<{ id: ID }>;
  const { db } = ctx;
  const template = templateFor(db, report);
  const backlog = backlogItems(ctx, siteId, report?.id ?? null);
  const parsed = weeklySubmitSchema(template.items, backlog.map((b) => b.id)).safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data as WeeklyFormInput;
  const fieldErrors: Record<string, string> = {};
  const today = toVnDate(ctx.now);
  v.backlog.forEach((b, i) => {
    const it = b.decision === "done" ? backlog.find((x) => x.id === b.actionItemId) : undefined;
    if (it?.status === "pending_confirm") fieldErrors[`backlog.${i}.decision`] = "Việc đã báo xong và đang chờ quản lý xác nhận, chỉ chuyển tuần được";
    else if (it && it.assigneeUserId !== ctx.user.id) fieldErrors[`backlog.${i}.decision`] = "Việc này giao cho người khác, chỉ chuyển tuần được";
  });
  v.newItems.forEach((n, i) => { if (n.dueDate < today) fieldErrors[`newItems.${i}.dueDate`] = `Hạn không được trước hôm nay (${formatDate(today)})`; });
  if (Object.keys(fieldErrors).length) return { ok: false, error: INVALID_MESSAGE, fieldErrors };

  const r = upsert(ctx, siteId, weekStart, report);
  writeContent(r, template, v, new Set(backlog.map((b) => b.id)));
  // Việc từ khảo sát chỉ tới Chờ xác nhận, nguồn khác thì đóng luôn (Q4)
  for (const b of v.backlog) {
    const it = b.decision === "done" ? backlog.find((x) => x.id === b.actionItemId) : undefined;
    if (it) setActionItemStatus(ctx, it.id, { status: reportDoneStatus(it.sourceType), resolution: b.note });
  }
  for (const n of v.newItems) {
    insertActionItem(db, { siteId, projectId: r.projectId || null, sourceType: "weekly_report", weeklyReportId: r.id, title: n.title, description: `Ghi trong báo cáo tuần ${weekLabel(weekStart)}`, assigneeUserId: defaultAssignee(db, siteId), dueDate: n.dueDate, userId: ctx.user.id }, ctx.now);
  }
  const before = { status: "draft" };
  // newItems đã thành việc cần xử lý: xóa khỏi báo cáo để nộp lại (sau trả về) không tạo trùng
  Object.assign(r, { newItems: [], status: "submitted", firstSubmittedAt: r.firstSubmittedAt ?? toIsoVn(ctx.now), submittedAt: toIsoVn(ctx.now), submittedBy: ctx.user.id, commanderId: ctx.user.employeeId!, summary: computeWeeklySummary(db, siteId, weekStart, ctx.now), returnedAt: null, reviewNote: null });
  recordAudit(db, { userId: ctx.user.id, action: "weekly_report.submit", entityType: "weekly_report", entityId: r.id, summary: `Nộp báo cáo tuần ${weekLabel(weekStart)}`, before, after: { status: "submitted", backlog: r.backlog } });
  return { ok: true, data: { id: r.id } };
}

// ===== Web =====
function findReport(ctx: Ctx, id: ID): WeeklyReport {
  const r = ctx.db.weeklyReports.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy báo cáo tuần.");
  assertSiteInScope(ctx, r.siteId);
  return r;
}

export function getWeeklyReport(ctx: Ctx, id: ID): WeeklyReportDetail {
  requirePerm(ctx, "weekly_report.read");
  const r = findReport(ctx, id);
  const { db } = ctx;
  const template = db.weeklyTemplates.find((t) => t.id === r.templateId)!;
  return {
    id, weekStart: r.weekStart, label: weekLabel(r.weekStart), siteId: r.siteId, siteName: db.sites.find((s) => s.id === r.siteId)!.name, commanderName: employeeName(db, r.commanderId),
    state: weeklyState(r, r.weekStart, ctx.now), submittedAt: r.submittedAt, lateDays: r.firstSubmittedAt ? lateDays(r.firstSubmittedAt, r.weekStart) : 0, templateVersion: template.version,
    answers: template.items.map((i) => { const a = r.answers.find((x) => x.itemId === i.id); return { id: i.id, content: i.content, itemType: i.itemType, value: a?.value ?? "", note: a?.note ?? "" }; }),
    summary: r.summary,
    incidents: !can(ctx.user, "incident.read") ? null : db.incidents.filter((i) => i.siteId === r.siteId && inWeek(i.occurredAt, r.weekStart)).sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
      .map((i) => ({ id: i.id, code: incidentCode(i.id), incidentType: i.incidentType, occurredAt: i.occurredAt, severity: i.severity, status: i.status })),
    backlog: r.backlog.map((b) => {
      const it = db.actionItems.find((a) => a.id === b.actionItemId);
      const pending = b.decision === "done" && Boolean(it && isActive(it));
      const outcome = b.decision === "carry" ? "Chuyển tuần sau" : !pending ? "Đã xử lý xong" : it!.status === "pending_confirm" ? "Đã báo xong, chờ xác nhận" : "Đã báo xong, nay đang mở lại";
      return { id: b.actionItemId, code: it?.code ?? "", title: it?.title ?? "", decision: b.decision, note: b.note, carriedWeeks: carriedWeeks(b.actionItemId, db.weeklyReports), pending, outcome };
    }),
    newItems: can(ctx.user, "action.read") ? listActionItems(ctx, { weeklyReportId: id }) : [], recommendation: r.recommendation,
    reviewNote: r.reviewNote, reviewerName: db.users.find((u) => u.id === r.reviewedBy)?.displayName ?? null, reviewedAt: r.reviewedAt, returned: r.returnedAt !== null,
    activity: auditFor(db, "weekly_report", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])),
    can: { review: can(ctx.user, "weekly_report.review") && r.status === "submitted" && inScope(ctx.user.scope, { branchId: db.sites.find((s) => s.id === r.siteId)!.branchId, siteIds: [r.siteId] }) },
  };
}

export function reviewWeeklyReport(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "weekly_report.review");
  const r = findReport(ctx, id);
  if (r.status !== "submitted") return { ok: false, error: r.status === "reviewed" ? "Báo cáo đã được duyệt trước đó." : "Báo cáo chưa nộp nên chưa duyệt được." };
  const parsed = weeklyReviewSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { decision, note } = parsed.data;
  const nowIso = toIsoVn(ctx.now);
  if (decision === "approve") Object.assign(r, { status: "reviewed", reviewedAt: nowIso, reviewedBy: ctx.user.id, reviewNote: note || null });
  else Object.assign(r, { status: "draft", returnedAt: nowIso, reviewedBy: ctx.user.id, reviewNote: note });
  recordAudit(ctx.db, { userId: ctx.user.id, action: decision === "approve" ? "weekly_report.review" : "weekly_report.return", entityType: "weekly_report", entityId: id, summary: decision === "approve" ? "Duyệt báo cáo tuần" : "Trả lại báo cáo tuần để sửa", before: { status: "submitted" }, after: { status: r.status, note } });
  return { ok: true, data: undefined };
}

export function getWeeklyTemplates(ctx: Ctx): WeeklyReportTemplate[] {
  requirePerm(ctx, "weekly_report.configure");
  return [...ctx.db.weeklyTemplates].sort((a, b) => b.version - a.version);
}

/** Mẫu đã có báo cáo đã nộp → tạo phiên bản mới; chưa dùng → sửa tại chỗ (Q28) */
export function updateWeeklyTemplate(ctx: Ctx, raw: unknown): ActionResult<{ version: number }> {
  requirePerm(ctx, "weekly_report.configure");
  const parsed = weeklyTemplateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const current = activeTemplate(db);
  const items: WeeklyTemplateItem[] = parsed.data.items.map((i, k) => ({ id: nextId("wi"), seq: k + 1, ...i }));
  const before = { name: current.name, version: current.version, items: current.items };
  const used = db.weeklyReports.some((r) => r.templateId === current.id);
  let target = current;
  if (used) {
    current.active = false;
    target = { id: nextId("wt"), name: parsed.data.name, version: current.version + 1, active: true, items, createdAt: toIsoVn(ctx.now) };
    db.weeklyTemplates.push(target);
  } else Object.assign(current, { name: parsed.data.name, items });
  recordAudit(db, { userId: ctx.user.id, action: "weekly_template.update", entityType: "weekly_template", entityId: target.id, summary: `Lưu mẫu báo cáo tuần phiên bản ${target.version}`, before, after: { name: target.name, version: target.version, items } });
  return { ok: true, data: { version: target.version } };
}
