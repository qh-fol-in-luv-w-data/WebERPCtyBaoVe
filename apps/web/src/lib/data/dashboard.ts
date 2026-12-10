import { computeSlotStatus, summarizeStatuses, type StatusSummary } from "@/lib/domain/patrol";
import { DASHBOARD_RANGE_DAYS, DASHBOARD_RANGE_LABEL, parseDashboardRange, type DashboardRange } from "@/lib/domain/dashboard-range";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import type { CertStatus } from "@/lib/domain/employee";
import { can } from "@/lib/domain/permissions";
import { ensureSlotsFor } from "@/lib/mock/store";
import { listEmployeeRows } from "./employees";
import { requirePerm } from "./guards";
import { boardExceptions, buildSiteBoard, submissionIndex, type BoardCell, type BoardException, type SiteBoard } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";

/**
 * Mỗi phần của Tổng quan chỉ có dữ liệu khi người dùng có quyền xem trang đích của phần đó (null = ẩn hẳn, không hiện 0):
 * tuần tra/ngoại lệ/sự cố/tuân thủ theo mục tiêu ↔ patrol.read (/tuan-tra, /su-co); chứng chỉ ↔ employee.read (/nhan-su);
 * báo cáo chờ duyệt ↔ report.read (/bao-cao-ngay).
 */
export interface DashboardKpis { today: StatusSummary | null; yesterday: StatusSummary | null; openIncidents: number | null; certExpiring: number | null; certExpired: number | null; pendingReports: number | null }
export interface DashboardRangeInfo { key: DashboardRange; label: string; from: ISODate; to: ISODate }
export interface SiteCompliance { siteId: ID; name: string; compliance: number | null }
export interface ExpiringCert { employeeId: ID; code: string; name: string; expiry: ISODate | null; status: CertStatus }
export interface DashboardData extends DashboardKpis {
  range: DashboardRangeInfo; bySite: SiteCompliance[] | null; exceptions: BoardException[] | null; expiringList: ExpiringCert[] | null;
}

const merge = (boards: SiteBoard[]) => summarizeStatuses(boards.flatMap((b) => b.rows.flatMap((r) => r.cells)).filter((c): c is BoardCell => c !== null).map((c) => c.status));

function certRows(ctx: Ctx) {
  return listEmployeeRows(ctx).filter((e) => e.status !== "terminated" && (e.certStatus === "expiring" || e.certStatus === "expired"));
}

export function dashboardKpis(ctx: Ctx): DashboardKpis {
  requirePerm(ctx, "dashboard.read");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const sites = sitesInScope(db, ctx.scope);
  const siteIds = new Set(sites.map((s) => s.id));
  const patrol = can(ctx.user, "patrol.read");
  const subs = submissionIndex(db);
  const certs = can(ctx.user, "employee.read") ? certRows(ctx) : null;
  return {
    today: patrol ? merge(sites.map((s) => buildSiteBoard(db, s.id, today, ctx.now, subs))) : null,
    yesterday: patrol ? merge(sites.map((s) => buildSiteBoard(db, s.id, addDays(today, -1), ctx.now, subs))) : null,
    openIncidents: patrol ? db.incidents.filter((i) => siteIds.has(i.siteId) && i.status !== "resolved").length : null,
    certExpiring: certs ? certs.filter((e) => e.certStatus === "expiring").length : null,
    certExpired: certs ? certs.filter((e) => e.certStatus === "expired").length : null,
    pendingReports: can(ctx.user, "report.read") ? db.dailyReports.filter((r) => siteIds.has(r.siteId) && r.status === "draft").length : null,
  };
}

export function dashboardRange(ctx: Ctx, raw: unknown): DashboardRangeInfo {
  const key = parseDashboardRange(raw);
  const to = addDays(toVnDate(ctx.now), -1);
  return { key, label: DASHBOARD_RANGE_LABEL[key], from: addDays(to, -(DASHBOARD_RANGE_DAYS[key] - 1)), to };
}

/**
 * Tuân thủ theo mục tiêu trong khoảng (các ngày trọn vẹn, kết thúc hôm qua). Như compliance7d ở danh sách mục tiêu:
 * chỉ tính trên các ô đã sinh, không sinh ô cho ngày cũ (ngày chưa có ô = chưa có dữ liệu, không tính là bỏ sót).
 */
export function complianceBySite(ctx: Ctx, raw: unknown): { range: DashboardRangeInfo; bySite: SiteCompliance[] | null } {
  requirePerm(ctx, "dashboard.read");
  const range = dashboardRange(ctx, raw);
  if (!can(ctx.user, "patrol.read")) return { range, bySite: null };
  const { db } = ctx;
  const subs = submissionIndex(db);
  const sites = sitesInScope(db, ctx.scope);
  // Ngày cuối (hôm qua) luôn có ô như lưới tuần tra; các ngày trước chỉ tính ô đã có
  ensureSlotsFor(range.to);
  const activePoints = new Set(db.patrolPoints.filter((p) => p.active).map((p) => p.id));
  return {
    range,
    bySite: sites.map((s) => ({
      siteId: s.id, name: s.name,
      compliance: summarizeStatuses(db.slots.filter((sl) => sl.siteId === s.id && activePoints.has(sl.patrolPointId) && sl.slotDate >= range.from && sl.slotDate <= range.to)
        .map((sl) => computeSlotStatus(sl, subs.get(sl.id), ctx.now))).compliancePct,
    })),
  };
}

export function dashboardExceptions(ctx: Ctx): BoardException[] | null {
  requirePerm(ctx, "dashboard.read");
  if (!can(ctx.user, "patrol.read")) return null;
  const { db } = ctx;
  const subs = submissionIndex(db);
  const today = toVnDate(ctx.now);
  return boardExceptions(sitesInScope(db, ctx.scope).map((s) => buildSiteBoard(db, s.id, today, ctx.now, subs)), 8);
}

export function expiringCerts(ctx: Ctx): ExpiringCert[] | null {
  requirePerm(ctx, "dashboard.read");
  if (!can(ctx.user, "employee.read")) return null;
  return certRows(ctx).sort((a, b) => (a.certExpiry ?? "").localeCompare(b.certExpiry ?? "")).slice(0, 6)
    .map((e) => ({ employeeId: e.id, code: e.code, name: e.fullName, expiry: e.certExpiry, status: e.certStatus }));
}

/** Toàn bộ dữ liệu Tổng quan (trang dựng từng phần riêng để mỗi phần có trạng thái tải/lỗi riêng) */
export function dashboardData(ctx: Ctx, range: DashboardRange = "hom-qua"): DashboardData {
  const c = complianceBySite(ctx, range);
  return { ...dashboardKpis(ctx), range: c.range, bySite: c.bySite, exceptions: dashboardExceptions(ctx), expiringList: expiringCerts(ctx) };
}
