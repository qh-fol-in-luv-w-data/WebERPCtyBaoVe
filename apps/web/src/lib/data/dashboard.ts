import { summarizeStatuses, type StatusSummary } from "@/lib/domain/patrol";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import type { CertStatus } from "@/lib/domain/employee";
import { listEmployeeRows } from "./employees";
import { requirePerm } from "./guards";
import { boardExceptions, buildSiteBoard, submissionIndex, type BoardCell, type BoardException, type SiteBoard } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { can } from "@/lib/domain/permissions";

export interface DashboardData {
  today: StatusSummary; yesterday: StatusSummary; openIncidents: number; certExpiring: number; certExpired: number; pendingReports: number;
  bySite: { siteId: ID; name: string; compliance: number | null }[]; exceptions: BoardException[];
  expiringList: { employeeId: ID; code: string; name: string; expiry: ISODate | null; status: CertStatus }[];
}

const merge = (boards: SiteBoard[]) => summarizeStatuses(boards.flatMap((b) => b.rows.flatMap((r) => r.cells)).filter((c): c is BoardCell => c !== null).map((c) => c.status));

export function dashboardData(ctx: Ctx): DashboardData {
  requirePerm(ctx, "dashboard.read");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const yesterday = addDays(today, -1);
  const sites = sitesInScope(db, ctx.scope);
  const siteIds = new Set(sites.map((s) => s.id));
  const subs = submissionIndex(db);
  const todayBoards = sites.map((s) => buildSiteBoard(db, s.id, today, ctx.now, subs));
  const yBoards = sites.map((s) => buildSiteBoard(db, s.id, yesterday, ctx.now, subs));
  const employees = can(ctx.user, "employee.read") ? listEmployeeRows(ctx) : [];
  const certRows = employees.filter((e) => e.status !== "terminated" && (e.certStatus === "expiring" || e.certStatus === "expired"));
  return {
    today: merge(todayBoards), yesterday: merge(yBoards),
    openIncidents: db.incidents.filter((i) => siteIds.has(i.siteId) && i.status !== "resolved").length,
    certExpiring: certRows.filter((e) => e.certStatus === "expiring").length,
    certExpired: certRows.filter((e) => e.certStatus === "expired").length,
    pendingReports: db.dailyReports.filter((r) => siteIds.has(r.siteId) && r.status === "draft").length,
    bySite: yBoards.map((b) => ({ siteId: b.site.id, name: b.site.name, compliance: b.summary.compliancePct })),
    exceptions: boardExceptions(todayBoards, 8),
    expiringList: certRows.sort((a, b) => (a.certExpiry ?? "").localeCompare(b.certExpiry ?? "")).slice(0, 6)
      .map((e) => ({ employeeId: e.id, code: e.code, name: e.fullName, expiry: e.certExpiry, status: e.certStatus })),
  };
}
