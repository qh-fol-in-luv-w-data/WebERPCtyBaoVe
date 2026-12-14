import { can } from "@/lib/domain/permissions";
import type { AttendanceMinutes, ID, ISODate, PayrollStatus, Payslip, PayslipLine } from "@/lib/domain/types";
import { toVnDate } from "@/lib/domain/time";
import type { Db } from "@/lib/mock/store";
import { ForbiddenError, NotFoundError } from "./errors";
import { getCompany } from "./settings";
import type { Ctx } from "./types";

export interface PayslipDetail {
  id: ID; periodCode: string; periodStart: ISODate; periodEnd: ISODate; periodStatus: PayrollStatus;
  company: { name: string; hotline: string };
  employee: { id: ID; code: string; name: string; jobTitle: string; siteNames: string[] };
  minutes: AttendanceMinutes; earnings: PayslipLine[]; allowances: PayslipLine[]; deductions: PayslipLine[];
  grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: Payslip["rateSnapshot"]; formulaSnapshot: Payslip["formulaSnapshot"]; calculatedAt: string;
}
export interface PayslipRow { id: ID; periodCode: string; periodStart: ISODate; periodEnd: ISODate; netVnd: number; lockedAt: string | null }

function toDetail(db: Db, s: Payslip, today: ISODate): PayslipDetail {
  const p = db.payrollPeriods.find((x) => x.id === s.periodId)!;
  const e = db.employees.find((x) => x.id === s.employeeId)!;
  const c = getCompany(db);
  // Mục tiêu đang làm trong kỳ (giao giữa phân công và kỳ), dùng cho đầu phiếu
  const until = p.endDate < today ? p.endDate : today;
  const siteIds = db.assignments.filter((a) => a.employeeId === e.id && a.startDate <= until && (a.endDate === null || a.endDate >= p.startDate)).map((a) => a.siteId);
  const siteNames = [...new Set(siteIds)].map((id) => db.sites.find((x) => x.id === id)?.name ?? "").filter(Boolean);
  return {
    id: s.id, periodCode: p.code, periodStart: p.startDate, periodEnd: p.endDate, periodStatus: p.status,
    company: { name: c.name, hotline: c.hotline },
    employee: { id: e.id, code: e.code, name: e.fullName, jobTitle: e.jobTitle, siteNames },
    minutes: s.totalMinutes, earnings: s.lines.filter((l) => l.kind === "earning"), allowances: s.lines.filter((l) => l.kind === "allowance"),
    deductions: s.lines.filter((l) => l.kind === "deduction"), grossVnd: s.grossVnd, deductionVnd: s.deductionVnd, netVnd: s.netVnd,
    rateSnapshot: s.rateSnapshot, formulaSnapshot: s.formulaSnapshot, calculatedAt: s.calculatedAt,
  };
}

/**
 * Phiếu lương: kế toán/quản trị xem mọi phiếu (payroll.read); nhân viên chỉ xem phiếu của mình ở kỳ đã khóa (L13).
 * Phiếu người khác hoặc kỳ chưa khóa trả NotFound để không lộ phiếu có tồn tại (NFR-1).
 */
export function getPayslip(ctx: Ctx, id: ID): PayslipDetail {
  const { db, user } = ctx;
  const full = can(user, "payroll.read");
  if (!full && !can(user, "payslip.self")) throw new ForbiddenError();
  const s = db.payslips.find((x) => x.id === id);
  if (!s) throw new NotFoundError("Không tìm thấy phiếu lương.");
  if (!full) {
    const p = db.payrollPeriods.find((x) => x.id === s.periodId);
    if (s.employeeId !== user.employeeId || p?.status !== "locked") throw new NotFoundError("Không tìm thấy phiếu lương.");
  }
  return toDetail(db, s, toVnDate(ctx.now));
}

/** Phiếu lương của chính mình, chỉ kỳ đã khóa, mới nhất trước */
export function myPayslips(ctx: Ctx): PayslipRow[] {
  const { db, user } = ctx;
  if (!can(user, "payslip.self")) throw new ForbiddenError();
  if (!user.employeeId) return [];
  return db.payslips.filter((s) => s.employeeId === user.employeeId).flatMap((s) => {
    const p = db.payrollPeriods.find((x) => x.id === s.periodId);
    return p?.status === "locked" ? [{ id: s.id, periodCode: p.code, periodStart: p.startDate, periodEnd: p.endDate, netVnd: s.netVnd, lockedAt: p.lockedAt }] : [];
  }).sort((a, b) => b.periodCode.localeCompare(a.periodCode));
}
