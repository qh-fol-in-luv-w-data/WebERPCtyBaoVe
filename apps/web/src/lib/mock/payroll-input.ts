import type { ISODate, PayFormula, PayrollPeriod } from "@/lib/domain/types";
import { sha256Hex } from "./photo";
import type { Db } from "./store";

const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));

/** Công thức đang áp dụng cho kỳ bắt đầu ở `periodStartDate` (luật L4) */
export function formulaForPeriod(db: Pick<Db, "payFormulas">, periodStartDate: ISODate): PayFormula {
  const candidates = db.payFormulas.filter((f) => f.code === "LUONG_GIO" && f.status !== "draft" && f.effectiveFrom !== null && f.effectiveFrom <= periodStartDate)
    .sort((a, b) => b.version - a.version);
  return candidates[0] ?? db.payFormulas.find((f) => f.code === "LUONG_GIO" && f.status === "active")!;
}

/**
 * Dấu vân tay dữ liệu đầu vào của một kỳ lương (Q14): bản chấm công đã duyệt lương trong kỳ, đơn giá giao kỳ,
 * điều chỉnh của kỳ, công thức của kỳ. Khóa kỳ đòi dấu này khớp lần tính gần nhất.
 */
export function payrollInputHash(db: Db, period: Pick<PayrollPeriod, "id" | "startDate" | "endDate">): string {
  const records = byId(db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate));
  const adjustments = byId(db.payrollAdjustments.filter((a) => a.periodId === period.id));
  const empIds = [...new Set([...records.map((r) => r.employeeId), ...adjustments.map((a) => a.employeeId)])].sort();
  const jobTitles = empIds.map((id) => [id, db.employees.find((e) => e.id === id)?.jobTitle ?? ""]);
  const rates = byId(db.payRates.filter((r) => r.effectiveFrom <= period.endDate && (r.effectiveTo === null || r.effectiveTo >= period.startDate)))
    .map((r) => [r.id, r.employeeId, r.jobTitle, r.hourlyRateVnd, r.effectiveFrom, r.effectiveTo]);
  const formula = formulaForPeriod(db, period.startDate);
  return sha256Hex(JSON.stringify({
    records: records.map((r) => [r.id, r.employeeId, r.workDate, r.minutes.regular, r.minutes.night, r.minutes.overtime, r.minutes.holiday]),
    jobTitles,
    rates,
    adjustments: adjustments.map((a) => [a.id, a.employeeId, a.componentId, a.amountVnd]),
    formula: [formula.id, formula.version, formula.expression],
  }));
}
