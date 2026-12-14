import type { PayrollPeriod } from "@/lib/domain/types";
import { sha256Hex } from "./photo";
import type { Db } from "./store";

const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));

/**
 * Dấu vân tay dữ liệu đầu vào của một kỳ lương (Q14): bản chấm công đã duyệt lương trong kỳ, đơn giá giao kỳ,
 * điều chỉnh của kỳ, công thức đang dùng. Khóa kỳ đòi dấu này khớp lần tính gần nhất.
 */
export function payrollInputHash(db: Db, period: Pick<PayrollPeriod, "id" | "startDate" | "endDate">): string {
  const records = byId(db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate))
    .map((r) => [r.id, r.employeeId, r.workDate, r.minutes.regular, r.minutes.night, r.minutes.overtime, r.minutes.holiday]);
  const rates = byId(db.payRates.filter((r) => r.effectiveFrom <= period.endDate && (r.effectiveTo === null || r.effectiveTo >= period.startDate)))
    .map((r) => [r.id, r.employeeId, r.jobTitle, r.hourlyRateVnd, r.effectiveFrom, r.effectiveTo]);
  const adjustments = byId(db.payrollAdjustments.filter((a) => a.periodId === period.id)).map((a) => [a.id, a.employeeId, a.componentId, a.amountVnd]);
  const formula = db.payFormulas.find((f) => f.status === "active");
  return sha256Hex(JSON.stringify({ records, rates, adjustments, formula: formula ? [formula.id, formula.version, formula.expression] : null }));
}
