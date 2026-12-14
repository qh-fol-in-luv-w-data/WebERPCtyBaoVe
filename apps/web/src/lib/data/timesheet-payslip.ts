import { can } from "@/lib/domain/permissions";
import type { ID } from "@/lib/domain/types";
import type { Ctx } from "./types";

/**
 * Đường dẫn "Phiếu lương kỳ này" trên bảng công (spec 6.2). Chỉ có khi kỳ đã tính và người xem mở được phiếu:
 * payroll.read mở phiếu trên web; chính chủ có payslip.self mở trên app khi kỳ đã khóa.
 */
export function timesheetPayslipHref(ctx: Ctx, employeeId: ID, periodCode: string): string | null {
  const { db, user } = ctx;
  const period = db.payrollPeriods.find((p) => p.code === periodCode);
  if (!period || period.status === "open") return null;
  const slip = db.payslips.find((s) => s.periodId === period.id && s.employeeId === employeeId);
  if (!slip) return null;
  if (can(user, "payroll.read")) return `/luong/phieu/${slip.id}`;
  if (period.status === "locked" && user.employeeId === employeeId && can(user, "payslip.self") && can(user, "patrol.submit")) return `/m/phieu-luong/${slip.id}`;
  return null;
}
