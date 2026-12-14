import { evalFormula, parseFormula } from "./formula";
import { formatDate, formatVnd } from "./format";
import type { AttendanceMinutes, ComponentKind, ID, ISODate, PayRate, PayslipLine } from "./types";

export class PayrollError extends Error { constructor(message: string) { super(message); this.name = "PayrollError"; } }

const covers = (r: Pick<PayRate, "effectiveFrom" | "effectiveTo">, date: ISODate) => r.effectiveFrom <= date && (r.effectiveTo === null || date <= r.effectiveTo);

/** Đơn giá áp cho một ngày: riêng người trước, rồi theo chức danh (ERD 10). Trả null nếu không có. */
export function pickRate(rates: readonly PayRate[], emp: { id: ID; jobTitle: string }, date: ISODate): PayRate | null {
  const own = rates.filter((r) => r.employeeId === emp.id && covers(r, date));
  if (own.length) return own.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0]!;
  const byTitle = rates.filter((r) => r.employeeId === null && r.jobTitle === emp.jobTitle && covers(r, date));
  return byTitle.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null;
}

/** Đơn giá mới không được chồng khoảng hiệu lực với đơn giá cùng đối tượng (ERD: exclusion constraint daterange) */
export function overlappingRates(rates: readonly PayRate[], c: Pick<PayRate, "employeeId" | "jobTitle" | "effectiveFrom" | "effectiveTo"> & { id?: ID }): PayRate[] {
  const end = (d: ISODate | null) => d ?? "9999-12-31";
  return rates.filter((r) => r.id !== c.id && r.employeeId === c.employeeId && r.jobTitle === c.jobTitle
    && r.effectiveFrom <= end(c.effectiveTo) && c.effectiveFrom <= end(r.effectiveTo));
}

export interface PayRecord { workDate: ISODate; minutes: AttendanceMinutes }
export interface PayAdjustmentInput { componentCode: string; componentName: string; kind: Exclude<ComponentKind, "earning">; amountVnd: number; note: string }
export interface PayslipCalc {
  minutes: AttendanceMinutes; lines: PayslipLine[]; grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: { rateId: ID; hourlyRateVnd: number; effectiveFrom: ISODate; source: "employee" | "job_title" }[];
}

/**
 * Tính phiếu lương (Q-L1…Q-L5). Bản chấm công được nhóm theo đơn giá áp cho ngày làm; mỗi nhóm tính công thức một lần
 * và ra một dòng "Lương giờ công". Mỗi dòng làm tròn tới đồng.
 */
export function calcPayslip(input: {
  employee: { id: ID; code: string; jobTitle: string };
  records: readonly PayRecord[]; rates: readonly PayRate[]; expression: string; adjustments: readonly PayAdjustmentInput[];
}): PayslipCalc {
  const ast = parseFormula(input.expression);
  const groups = new Map<ID, { rate: PayRate; m: AttendanceMinutes }>();
  const total: AttendanceMinutes = { regular: 0, night: 0, overtime: 0, holiday: 0 };
  for (const r of input.records) {
    const rate = pickRate(input.rates, input.employee, r.workDate);
    if (!rate) throw new PayrollError(`${input.employee.code} chưa có đơn giá áp cho ngày ${formatDate(r.workDate)}.`);
    const g = groups.get(rate.id) ?? { rate, m: { regular: 0, night: 0, overtime: 0, holiday: 0 } };
    for (const k of ["regular", "night", "overtime", "holiday"] as const) { g.m[k] += r.minutes[k]; total[k] += r.minutes[k]; }
    groups.set(rate.id, g);
  }
  const ordered = [...groups.values()].sort((a, b) => a.rate.effectiveFrom.localeCompare(b.rate.effectiveFrom));
  const lines: PayslipLine[] = ordered.map(({ rate, m }) => {
    const vars = { gio_thuong: m.regular / 60, gio_dem: m.night / 60, gio_them: m.overtime / 60, gio_le: m.holiday / 60, don_gia: rate.hourlyRateVnd };
    const hours = (m.regular + m.night + m.overtime + m.holiday) / 60;
    return {
      componentCode: "LUONG_GIO", kind: "earning",
      description: `Lương giờ công – đơn giá ${formatVnd(rate.hourlyRateVnd)}/giờ từ ${formatDate(rate.effectiveFrom)}`,
      quantity: Math.round(hours * 100) / 100, unitAmountVnd: rate.hourlyRateVnd, amountVnd: Math.round(evalFormula(ast, vars)),
    };
  });
  for (const a of input.adjustments) {
    if (!Number.isInteger(a.amountVnd) || a.amountVnd < 0) throw new PayrollError(`Số tiền của "${a.componentName}" phải là số nguyên không âm.`);
    lines.push({ componentCode: a.componentCode, kind: a.kind, description: a.note ? `${a.componentName} – ${a.note}` : a.componentName, quantity: null, unitAmountVnd: null, amountVnd: a.amountVnd });
  }
  const grossVnd = lines.filter((l) => l.kind !== "deduction").reduce((s, l) => s + l.amountVnd, 0);
  const deductionVnd = lines.filter((l) => l.kind === "deduction").reduce((s, l) => s + l.amountVnd, 0);
  return {
    minutes: total, lines, grossVnd, deductionVnd, netVnd: grossVnd - deductionVnd,
    rateSnapshot: ordered.map(({ rate }) => ({ rateId: rate.id, hourlyRateVnd: rate.hourlyRateVnd, effectiveFrom: rate.effectiveFrom, source: rate.employeeId ? "employee" : "job_title" })),
  };
}

/** Kỳ lương theo tháng: mã yyyy-MM, chốt công ngày 3 tháng sau (Q-L6) */
export function monthPeriod(code: string): { code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(code)) throw new PayrollError("Mã kỳ phải có dạng yyyy-MM.");
  const [y, m] = code.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { code, startDate: `${code}-01`, endDate: `${code}-${pad(last)}`, cutoffDate: `${ny}-${pad(nm)}-03` };
}
