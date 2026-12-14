import { randomBytes } from "node:crypto";
import { formatDate, formatTime } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { approveReportSchema, reportLinkSchema } from "@/lib/domain/report-schema";
import { diffDays, isRealDate, toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AccessLink, DailyReport, ID, ISODate, ISODateTime } from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { ensureSlotsFor, nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import type { GridBoard } from "@/components/patrol/patrol-grid";
import type { StatusSummary } from "@/lib/domain/patrol";
import { buildSiteBoard, submissionIndex, type BoardCell } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const REPORT_STATUS_LABEL: Record<DailyReport["status"], string> = { draft: "Chờ duyệt", approved: "Đã duyệt", sent: "Đã gửi KH" };
const LINK_DAYS = 7;

/** Chỉ gồm những gì DailyReportView hiển thị – an toàn để đưa ra trang công khai /r/[token]. */
export interface DailyReportData {
  report: { reportDate: ISODate; status: DailyReport["status"]; commanderNote: string | null; approvedAt: ISODateTime | null };
  site: { name: string };
  customer: { name: string };
  board: GridBoard & { summary: StatusSummary };
  incidents: { occurredAt: ISODateTime; incidentType: string; description: string; severity: "low" | "medium" | "high"; status: "open" | "in_progress" | "resolved" }[];
  photos: { url: string; caption: string }[];
  guards: { name: string; role: "Bảo vệ" | "Chỉ huy" }[];
  approvedByName: string | null;
}
export interface ReportRow { id: ID; siteId: ID; siteName: string; customerName: string; reportDate: ISODate; status: DailyReport["status"]; compliancePct: number | null; missed: number; incidents: number }
export interface LinkRow { id: ID; contactName: string; expiresAt: ISODateTime; state: "active" | "expired" | "revoked" }

export const DRAFT_WINDOW_DAYS = 31;

export function ensureDailyReports(db: Db, date: ISODate, now: Date, siteIds: ID[]): void {
  const today = toVnDate(now);
  if (!isRealDate(date) || date >= today || diffDays(date, today) > DRAFT_WINDOW_DAYS) return;
  for (const siteId of siteIds) {
    if (db.dailyReports.some((r) => r.siteId === siteId && r.reportDate === date)) continue;
    const ps = db.projectSites.find((x) => x.siteId === siteId && x.fromDate <= date && (x.toDate === null || date <= x.toDate));
    if (!ps) continue;
    db.dailyReports.push({ id: nextId("dr"), siteId, projectId: ps.projectId, reportDate: date, status: "draft", approvedBy: null, approvedAt: null, commanderNote: null });
  }
}

export function buildDailyReportData(db: Db, report: DailyReport, now: Date): DailyReportData {
  const subsIdx = submissionIndex(db);
  const board = buildSiteBoard(db, report.siteId, report.reportDate, now, subsIdx);
  const cells = board.rows.flatMap((r) => r.cells.filter((c): c is BoardCell => c !== null).map((c) => ({ c, point: r.point })));
  const subs = cells.map(({ c, point }) => ({ sub: subsIdx.get(c.slotId), point })).filter((x) => x.sub);
  const site = db.sites.find((s) => s.id === report.siteId)!;
  const subIds = new Set(subs.map((x) => x.sub!.id));
  const photos = [...subs].sort((a, b) => Number(b.sub!.overallResult === "unsafe") - Number(a.sub!.overallResult === "unsafe")).slice(0, 6)
    .map(({ sub, point }) => ({ url: sub!.photoUrls[0]!, caption: `${point.name} · ${formatTime(sub!.capturedAtDevice)}` }));
  const approvedByName = report.approvedBy ? db.users.find((u) => u.id === report.approvedBy)?.displayName ?? null : null;
  return {
    report: { reportDate: report.reportDate, status: report.status, commanderNote: report.commanderNote, approvedAt: report.approvedAt },
    site: { name: site.name },
    customer: { name: db.customers.find((c) => c.id === site.customerId)!.name },
    board: { site: { name: site.name }, date: board.date, columns: board.columns, summary: board.summary, rows: board.rows.map((r) => ({ point: { id: r.point.id, name: r.point.name, code: r.point.code }, cells: r.cells })) },
    incidents: db.incidents.filter((i) => i.siteId === report.siteId && ((i.submissionId && subIds.has(i.submissionId)) || toVnDate(new Date(i.occurredAt)) === report.reportDate))
      .map((i) => ({ occurredAt: i.occurredAt, incidentType: i.incidentType, description: i.description, severity: i.severity, status: i.status })),
    photos,
    // Phân công hiệu lực vào ngày báo cáo (không phải hôm nay): người đã rời sau ngày đó vẫn có tên, người đến sau thì không
    guards: db.assignments.filter((a) => a.siteId === report.siteId && a.startDate <= report.reportDate && (a.endDate === null || a.endDate >= report.reportDate))
      .map((a) => ({ name: db.employees.find((e) => e.id === a.employeeId)!.fullName, role: a.assignmentRole === "commander" ? "Chỉ huy" as const : "Bảo vệ" as const }))
      .sort((a, b) => (a.role === b.role ? 0 : a.role === "Chỉ huy" ? -1 : 1)),
    approvedByName,
  };
}

/**
 * Dữ liệu báo cáo để hiển thị (trang quản trị, danh sách và trang KH /r): báo cáo đã duyệt dùng bản chốt lúc duyệt,
 * chỉ trạng thái (đã duyệt → đã gửi KH) lấy theo hiện tại. Báo cáo nháp tính từ dữ liệu sống.
 * Báo cáo đã duyệt mà chưa có bản chốt (vd. S01 trong seed) được chốt ở lần đọc đầu tiên (Vòng N2).
 */
export function dailyReportDataFor(db: Db, report: DailyReport, now: Date): DailyReportData {
  if (report.status === "draft") return buildDailyReportData(db, report, now);
  const snap = (db.reportSnapshots[report.id] ??= buildDailyReportData(db, report, now));
  const copy = structuredClone(snap);
  copy.report.status = report.status;
  return copy;
}

/** Giờ hết hạn ân hạn muộn nhất của các ô thuộc ngày báo cáo (ô ca đêm kéo sang sáng hôm sau) */
function lastGraceUntil(db: Db, report: DailyReport): ISODateTime | null {
  ensureSlotsFor(report.reportDate);
  return db.slots.filter((s) => s.siteId === report.siteId && s.slotDate === report.reportDate)
    .reduce<ISODateTime | null>((max, s) => (max === null || Date.parse(s.graceUntil) > Date.parse(max) ? s.graceUntil : max), null);
}

function findReport(ctx: Ctx, id: ID): DailyReport {
  const r = ctx.db.dailyReports.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy báo cáo.");
  assertSiteInScope(ctx, r.siteId);
  return r;
}

export function listDailyReports(ctx: Ctx, filter: { date: ISODate }): ReportRow[] {
  requirePerm(ctx, "report.read");
  const { db } = ctx;
  if (!isRealDate(filter.date)) return [];
  const sites = sitesInScope(db, ctx.scope);
  ensureDailyReports(db, filter.date, ctx.now, sites.map((s) => s.id));
  return sites.flatMap((s) => {
    const r = db.dailyReports.find((x) => x.siteId === s.id && x.reportDate === filter.date);
    if (!r) return [];
    const data = dailyReportDataFor(db, r, ctx.now);
    return [{ id: r.id, siteId: s.id, siteName: s.name, customerName: data.customer.name, reportDate: r.reportDate, status: r.status, compliancePct: data.board.summary.compliancePct, missed: data.board.summary.missed, incidents: data.incidents.length }];
  });
}

function linkState(l: AccessLink, now: Date): LinkRow["state"] {
  if (l.revokedAt) return "revoked";
  return Date.parse(l.expiresAt) <= now.getTime() ? "expired" : "active";
}

export function getDailyReport(ctx: Ctx, id: ID) {
  requirePerm(ctx, "report.read");
  const r = findReport(ctx, id);
  const { db } = ctx;
  const data = dailyReportDataFor(db, r, ctx.now);
  return {
    data,
    links: db.accessLinks.filter((l) => l.purpose === "daily_report" && l.siteId === r.siteId && l.reportDate === r.reportDate).map((l) => ({ id: l.id, contactName: db.contacts.find((c) => c.id === l.customerContactId)?.fullName ?? "", expiresAt: l.expiresAt, state: linkState(l, ctx.now) })),
    contacts: !can(ctx.user, "report.approve") ? [] : db.contacts.filter((c) => c.customerId === db.sites.find((s) => s.id === r.siteId)!.customerId && c.receiveDailyReport).map((c) => ({ value: c.id, label: `${c.fullName} – ${c.email}` })),
    can: { approve: can(ctx.user, "report.approve") },
  };
}

export function approveDailyReport(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "report.approve");
  const r = findReport(ctx, id);
  if (r.status !== "draft") return { ok: false, error: "Báo cáo đã được duyệt trước đó." };
  const parsed = approveReportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const last = lastGraceUntil(ctx.db, r);
  if (last && ctx.now.getTime() <= Date.parse(last)) {
    return { ok: false, error: `Chưa thể duyệt: còn lượt tuần tra của ngày này chưa hết hạn (đến ${formatTime(last)} ${formatDate(last).slice(0, 5)})` };
  }
  Object.assign(r, { status: "approved", approvedBy: ctx.user.id, approvedAt: toIsoVn(ctx.now), commanderNote: parsed.data.note ?? r.commanderNote });
  // Chốt số liệu lúc duyệt: sau đó báo cáo và trang KH không tính lại từ dữ liệu sống
  ctx.db.reportSnapshots[r.id] = buildDailyReportData(ctx.db, r, ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "daily_report.approve", entityType: "daily_report", entityId: id, summary: "Duyệt báo cáo ngày", before: { status: "draft" }, after: { status: "approved", note: parsed.data.note } });
  return { ok: true, data: undefined };
}

export function createReportLink(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ token: string; path: string; expiresAt: ISODateTime }> {
  requirePerm(ctx, "report.approve");
  const r = findReport(ctx, id);
  if (r.status === "draft") return { ok: false, error: "Duyệt báo cáo trước khi gửi cho khách hàng." };
  const parsed = reportLinkSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const site = db.sites.find((s) => s.id === r.siteId)!;
  const contact = db.contacts.find((c) => c.id === parsed.data.contactId);
  if (!contact || contact.customerId !== site.customerId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { contactId: "Người nhận không thuộc khách hàng của mục tiêu này" } };
  if (!contact.receiveDailyReport) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { contactId: "Người nhận này không bật nhận báo cáo ngày" } };
  const token = randomBytes(24).toString("base64url");
  const expiresAt = toIsoVn(new Date(ctx.now.getTime() + LINK_DAYS * 86_400_000));
  db.accessLinks.push({ id: nextId("al"), tokenHash: sha256Hex(token), purpose: "daily_report", customerContactId: contact.id, projectId: r.projectId, siteId: r.siteId, reportDate: r.reportDate, expiresAt, revokedAt: null });
  r.status = "sent";
  recordAudit(db, { userId: ctx.user.id, action: "access_link.create", entityType: "daily_report", entityId: id, summary: `Tạo link gửi ${contact.fullName}, hiệu lực ${LINK_DAYS} ngày`, before: null, after: { contactId: contact.id, expiresAt } });
  return { ok: true, data: { token, path: `/r/${token}`, expiresAt } };
}

export function revokeReportLink(ctx: Ctx, reportId: ID, linkId: ID): ActionResult {
  requirePerm(ctx, "report.approve");
  const r = findReport(ctx, reportId);
  const l = ctx.db.accessLinks.find((x) => x.id === linkId && x.purpose === "daily_report" && x.siteId === r.siteId && x.reportDate === r.reportDate);
  if (!l) throw new NotFoundError("Không tìm thấy link.");
  if (l.revokedAt) return { ok: true, data: undefined };
  l.revokedAt = toIsoVn(ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "access_link.revoke", entityType: "daily_report", entityId: reportId, summary: "Thu hồi link gửi khách hàng", before: { revokedAt: null }, after: { revokedAt: l.revokedAt } });
  return { ok: true, data: undefined };
}

export function resolveAccessToken(db: Db, token: string, now: Date): { link: AccessLink; report: DailyReport } | null {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  const hash = sha256Hex(token);
  const link = db.accessLinks.find((l) => l.tokenHash === hash);
  if (!link || link.purpose !== "daily_report" || link.revokedAt || Date.parse(link.expiresAt) <= now.getTime()) return null;
  const report = db.dailyReports.find((r) => r.siteId === link.siteId && r.reportDate === link.reportDate);
  if (!report || report.status === "draft") return null;
  return { link, report };
}
