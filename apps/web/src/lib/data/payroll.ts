import { adjustmentSchema } from "@/lib/domain/dot3-schemas";
import { formatDate } from "@/lib/domain/format";
import { FormulaError } from "@/lib/domain/formula";
import { monthPeriod, pickRate } from "@/lib/domain/payroll";
import { buildValidXlsx } from "@/lib/domain/spreadsheet";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AttendanceMinutes, AttendanceStatus, AuditEntry, ID, ISODate, PayComponent, PayrollAdjustment, PayrollPeriod, PayrollStatus, Payslip } from "@/lib/domain/types";
import { payrollInputHash } from "@/lib/mock/payroll-input";
import { calcPayslips } from "@/lib/mock/seed-dot3";
import { nextId, type Db } from "@/lib/mock/store";
import { listPayableRecords, pendingInPeriod } from "./attendance";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { toCsv } from "./labor-book";
import { PayrollLockedError } from "./payroll-guard";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const AUDIT_ENTITY = "payroll_period";
export const LOCK_CONFIRM = "Khóa kỳ không mở lại được. Mọi sửa đổi sau đó phải làm bằng điều chỉnh ở kỳ sau.";
export const STALE_MESSAGE = "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa.";

export interface PeriodRow {
  id: ID; code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate; status: PayrollStatus;
  payslipCount: number; netTotalVnd: number; calculatedAt: string | null; lockedAt: string | null;
}
/** Một dòng bảng lương theo thứ tự cột Mẫu 01-LĐTL (spec giao diện 6.7) */
export interface PayrollSheetRow {
  payslipId: ID; employeeId: ID; employeeCode: string; employeeName: string; jobTitle: string;
  minutes: AttendanceMinutes; hourlyPayVnd: number; allowanceVnd: number; grossVnd: number; deductionVnd: number; netVnd: number;
}
export interface AdjustmentRow {
  id: ID; employeeId: ID; employeeCode: string; employeeName: string; componentCode: string; componentName: string;
  kind: PayComponent["kind"]; amountVnd: number; note: string; sourcePeriodCode: string | null; createdByName: string; createdAt: string;
}
export interface MissingRate { employeeId: ID; code: string; name: string; dates: ISODate[] }
export interface PeriodChecks {
  pending: { status: AttendanceStatus; count: number }[]; pendingTotal: number;
  missingRates: MissingRate[]; stale: boolean; calculated: boolean; periodEnded: boolean; canLock: boolean;
}
export interface PeriodDetail {
  period: PeriodRow; rows: PayrollSheetRow[];
  totals: { people: number; grossVnd: number; deductionVnd: number; netVnd: number };
  adjustments: AdjustmentRow[]; checks: PeriodChecks; activity: AuditEntry[]; userNames: Record<ID, string>;
  employeeOptions: { value: ID; label: string }[]; componentOptions: { value: ID; label: string }[]; lockedPeriods: string[];
}

const toRow = (db: Db, p: PayrollPeriod): PeriodRow => {
  const slips = db.payslips.filter((s) => s.periodId === p.id);
  return {
    id: p.id, code: p.code, startDate: p.startDate, endDate: p.endDate, cutoffDate: p.cutoffDate, status: p.status,
    payslipCount: slips.length, netTotalVnd: slips.reduce((s, x) => s + x.netVnd, 0), calculatedAt: p.calculatedAt, lockedAt: p.lockedAt,
  };
};

function findPeriod(db: Db, code: string): PayrollPeriod {
  const p = db.payrollPeriods.find((x) => x.code === code);
  if (!p) throw new NotFoundError("Không tìm thấy kỳ lương.");
  return p;
}

/** Dấu vân tay dữ liệu đầu vào của kỳ (Q14) */
export function periodInputHash(db: Db, period: Pick<PayrollPeriod, "id" | "startDate" | "endDate">): string {
  return payrollInputHash(db, period);
}

export function listPeriods(ctx: Ctx): PeriodRow[] {
  requirePerm(ctx, "payroll.read");
  return [...ctx.db.payrollPeriods].sort((a, b) => b.code.localeCompare(a.code)).map((p) => toRow(ctx.db, p));
}

/** Nhân viên có công đã duyệt lương nhưng thiếu đơn giá cho ngày làm (L7) */
export function missingRatesFor(db: Db, period: PayrollPeriod): MissingRate[] {
  const out = new Map<ID, MissingRate>();
  for (const r of listPayableRecords(db, period)) {
    const e = db.employees.find((x) => x.id === r.employeeId);
    if (!e || pickRate(db.payRates, e, r.workDate)) continue;
    const m = out.get(e.id) ?? { employeeId: e.id, code: e.code, name: e.fullName, dates: [] };
    if (!m.dates.includes(r.workDate)) m.dates.push(r.workDate);
    out.set(e.id, m);
  }
  return [...out.values()].map((m) => ({ ...m, dates: m.dates.sort() })).sort((a, b) => a.code.localeCompare(b.code));
}

function checksFor(db: Db, p: PayrollPeriod, today: ISODate): PeriodChecks {
  const pendingRecs = pendingInPeriod(db, p);
  const order: AttendanceStatus[] = ["open", "pending", "time_approved"];
  const pending = order.map((status) => ({ status, count: pendingRecs.filter((r) => r.status === status).length })).filter((x) => x.count > 0);
  const calculated = p.status !== "open";
  const stale = p.status === "calculated" && p.inputHash !== periodInputHash(db, p);
  const missingRates = missingRatesFor(db, p);
  const periodEnded = today > p.endDate;
  return { pending, pendingTotal: pendingRecs.length, missingRates, stale, calculated, periodEnded, canLock: p.status === "calculated" && !stale && pendingRecs.length === 0 && missingRates.length === 0 && periodEnded };
}

const sheetRow = (db: Db, s: Payslip): PayrollSheetRow => {
  const e = db.employees.find((x) => x.id === s.employeeId)!;
  const sum = (pred: (k: string) => boolean) => s.lines.filter((l) => pred(l.kind)).reduce((t, l) => t + l.amountVnd, 0);
  return {
    payslipId: s.id, employeeId: e.id, employeeCode: e.code, employeeName: e.fullName, jobTitle: e.jobTitle, minutes: s.totalMinutes,
    hourlyPayVnd: sum((k) => k === "earning"), allowanceVnd: sum((k) => k === "allowance"), grossVnd: s.grossVnd, deductionVnd: s.deductionVnd, netVnd: s.netVnd,
  };
};

export function adjustmentRows(db: Db, periodId: ID): AdjustmentRow[] {
  return db.payrollAdjustments.filter((a) => a.periodId === periodId).map((a) => {
    const e = db.employees.find((x) => x.id === a.employeeId);
    const c = db.payComponents.find((x) => x.id === a.componentId);
    return {
      id: a.id, employeeId: a.employeeId, employeeCode: e?.code ?? "", employeeName: e?.fullName ?? "", componentCode: c?.code ?? "", componentName: c?.name ?? "",
      kind: c?.kind ?? "allowance", amountVnd: a.amountVnd, note: a.note, sourcePeriodCode: a.sourcePeriodCode,
      createdByName: db.users.find((u) => u.id === a.createdBy)?.displayName ?? "", createdAt: a.createdAt,
    };
  }).sort((a, b) => a.employeeCode.localeCompare(b.employeeCode) || a.createdAt.localeCompare(b.createdAt));
}

export function getPeriod(ctx: Ctx, code: string): PeriodDetail {
  requirePerm(ctx, "payroll.read");
  const { db } = ctx;
  const p = findPeriod(db, code);
  const rows = db.payslips.filter((s) => s.periodId === p.id).map((s) => sheetRow(db, s)).sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
  const activity = auditFor(db, AUDIT_ENTITY, p.id);
  const userNames = Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));
  return {
    period: toRow(db, p), rows,
    totals: { people: rows.length, grossVnd: rows.reduce((s, r) => s + r.grossVnd, 0), deductionVnd: rows.reduce((s, r) => s + r.deductionVnd, 0), netVnd: rows.reduce((s, r) => s + r.netVnd, 0) },
    adjustments: adjustmentRows(db, p.id), checks: checksFor(db, p, toVnDate(ctx.now)), activity, userNames,
    employeeOptions: db.employees.filter((e) => e.status !== "terminated" || (e.terminationDate ?? "") >= p.startDate)
      .sort((a, b) => a.code.localeCompare(b.code)).map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` })),
    componentOptions: db.payComponents.filter((c) => c.active && c.kind !== "earning").map((c) => ({ value: c.id, label: `${c.name} (${c.kind === "deduction" ? "khấu trừ" : "phụ cấp"})` })),
    lockedPeriods: db.payrollPeriods.filter((x) => x.status === "locked").map((x) => x.code).sort().reverse(),
  };
}

const nextCode = (code: string) => {
  const [y, m] = code.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/** Tạo kỳ tháng kế tiếp; chỉ khi kỳ liền trước đã khóa hoặc chưa có kỳ nào (L6) */
export function createPeriod(ctx: Ctx): ActionResult<{ code: string }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const last = [...db.payrollPeriods].sort((a, b) => a.code.localeCompare(b.code)).at(-1);
  if (last && last.status !== "locked") return { ok: false, error: `Kỳ ${last.code} chưa khóa. Khóa kỳ đó trước khi tạo kỳ mới.` };
  const code = last ? nextCode(last.code) : toIsoVn(ctx.now).slice(0, 7);
  const p: PayrollPeriod = { id: `pp-${code}`, ...monthPeriod(code), status: "open", calculatedAt: null, calculatedBy: null, inputHash: null, lockedAt: null, lockedBy: null };
  db.payrollPeriods.push(p);
  recordAudit(db, { userId: ctx.user.id, action: "payroll.create", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Tạo kỳ lương ${code}`, before: null, after: { code } });
  return { ok: true, data: { code } };
}

/** Tính (hoặc tính lại) kỳ. Thiếu đơn giá thì trả danh sách và không lưu phiếu nào (L7). */
export function calculatePeriod(ctx: Ctx, code: string): ActionResult<{ payslips: number } | { missingRates: MissingRate[] }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const p = findPeriod(db, code);
  if (p.status === "locked") throw new PayrollLockedError();
  const missingRates = missingRatesFor(db, p);
  if (missingRates.length) return { ok: true, data: { missingRates } };
  const at = toIsoVn(ctx.now);
  let slips: Payslip[];
  try {
    slips = calcPayslips(db, p.id, at);
  } catch (e) {
    if (e instanceof FormulaError) return { ok: false, error: `Lỗi tính công thức: ${e.message}` };
    throw e;
  }
  const before = { status: p.status, payslips: db.payslips.filter((s) => s.periodId === p.id).length };
  db.payslips = db.payslips.filter((s) => s.periodId !== p.id).concat(slips);
  Object.assign(p, { status: "calculated", calculatedAt: at, calculatedBy: ctx.user.id, inputHash: periodInputHash(db, p) });
  recordAudit(db, { userId: ctx.user.id, action: "payroll.calculate", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Tính lương: ${slips.length} phiếu`, before, after: { status: p.status, payslips: slips.length } });
  return { ok: true, data: { payslips: slips.length } };
}

/** Khóa kỳ (L8, Ruling 3-3): đã tính, không còn bản chấm công chưa duyệt, đủ đơn giá, dữ liệu không đổi, đã qua ngày cuối kỳ */
export function lockPeriod(ctx: Ctx, code: string): ActionResult {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const p = findPeriod(db, code);
  if (p.status === "locked") return { ok: false, error: "Kỳ này đã khóa." };
  if (p.status !== "calculated") return { ok: false, error: "Tính lương trước khi khóa kỳ." };
  const pending = pendingInPeriod(db, p).length;
  if (pending > 0) return { ok: false, error: `Còn ${pending} bản chấm công trong kỳ chưa duyệt lương. Duyệt hoặc từ chối trước khi khóa.` };
  if (missingRatesFor(db, p).length > 0) return { ok: false, error: "Vẫn còn nhân viên thiếu đơn giá. Thêm đơn giá và tính lại." };
  if (p.inputHash !== periodInputHash(db, p)) return { ok: false, error: STALE_MESSAGE };
  if (toVnDate(ctx.now) <= p.endDate) return { ok: false, error: `Chỉ khóa kỳ sau ngày cuối kỳ (${formatDate(p.endDate)}).` };
  Object.assign(p, { status: "locked", lockedAt: toIsoVn(ctx.now), lockedBy: ctx.user.id });
  recordAudit(db, { userId: ctx.user.id, action: "payroll.lock", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Khóa kỳ lương ${p.code}`, before: { status: "calculated" }, after: { status: "locked" } });
  return { ok: true, data: undefined };
}

export function addAdjustment(ctx: Ctx, code: string, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const p = findPeriod(db, code);
  if (p.status === "locked") throw new PayrollLockedError();
  const parsed = adjustmentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const e = db.employees.find((x) => x.id === v.employeeId);
  if (!e) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Không tìm thấy nhân viên" } };
  const c = db.payComponents.find((x) => x.id === v.componentId);
  if (!c || !c.active || c.kind === "earning") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { componentId: "Chọn khoản phụ cấp hoặc khấu trừ đang dùng" } };
  if (v.sourcePeriodCode && !db.payrollPeriods.some((x) => x.code === v.sourcePeriodCode && x.status === "locked")) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { sourcePeriodCode: "Chỉ chọn kỳ lương đã khóa" } };
  }
  const a: PayrollAdjustment = { id: nextId("pa"), periodId: p.id, employeeId: e.id, componentId: c.id, amountVnd: v.amountVnd, note: v.note, sourcePeriodCode: v.sourcePeriodCode || null, createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now) };
  db.payrollAdjustments.push(a);
  recordAudit(db, { userId: ctx.user.id, action: "payroll.adjust", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Thêm ${c.name} cho ${e.code}: ${v.amountVnd.toLocaleString("vi-VN")} đ`, before: null, after: a });
  return { ok: true, data: { id: a.id } };
}

export function removeAdjustment(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const a = db.payrollAdjustments.find((x) => x.id === id);
  if (!a) throw new NotFoundError();
  const p = db.payrollPeriods.find((x) => x.id === a.periodId)!;
  if (p.status === "locked") throw new PayrollLockedError();
  db.payrollAdjustments = db.payrollAdjustments.filter((x) => x.id !== id);
  recordAudit(db, { userId: ctx.user.id, action: "payroll.adjust_remove", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Xóa điều chỉnh ${a.amountVnd.toLocaleString("vi-VN")} đ`, before: a, after: null });
  return { ok: true, data: undefined };
}

/** Cột theo Mẫu 01-LĐTL, lược cột không áp dụng (spec giao diện 6.7) */
export const PAYROLL_CSV_HEADER = [
  "STT", "Mã NV", "Họ tên", "Giờ thường", "Giờ đêm", "Giờ làm thêm", "Giờ lễ",
  "Lương giờ công", "Phụ cấp", "Tổng thu nhập", "Khấu trừ", "Thực lĩnh",
] as const;

const hours = (m: number) => String(Math.round((m / 60) * 100) / 100);

/** CSV UTF-8 có BOM (L12), số tiền không dấu phân cách; ghi audit payroll.export */
export function payrollCsv(ctx: Ctx, code: string): { csv: string; filename: string } {
  requirePerm(ctx, "payroll.manage");
  const d = getPeriod(ctx, code);
  const rows = d.rows.map((r, i) => [
    String(i + 1), r.employeeCode, r.employeeName,
    hours(r.minutes.regular), hours(r.minutes.night), hours(r.minutes.overtime), hours(r.minutes.holiday),
    String(r.hourlyPayVnd), String(r.allowanceVnd), String(r.grossVnd), String(r.deductionVnd), String(r.netVnd),
  ]);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "payroll.export", entityType: AUDIT_ENTITY, entityId: d.period.id, summary: `Xuất bảng lương ${code} (${rows.length} dòng)`, before: null, after: null });
  return { csv: toCsv(PAYROLL_CSV_HEADER, rows), filename: `bang-luong-${code}.csv` };
}

/** Xuất bảng lương Excel (.xlsx) với đúng cột và số liệu như payrollCsv; ghi audit payroll.export */
export function payrollXlsx(ctx: Ctx, code: string): { bytes: Buffer; filename: string } {
  requirePerm(ctx, "payroll.manage");
  const d = getPeriod(ctx, code);
  const rows = d.rows.map((r, i) => [
    String(i + 1), r.employeeCode, r.employeeName,
    hours(r.minutes.regular), hours(r.minutes.night), hours(r.minutes.overtime), hours(r.minutes.holiday),
    String(r.hourlyPayVnd), String(r.allowanceVnd), String(r.grossVnd), String(r.deductionVnd), String(r.netVnd),
  ]);
  const bytes = buildValidXlsx("Bang luong", [[...PAYROLL_CSV_HEADER], ...rows]);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "payroll.export", entityType: AUDIT_ENTITY, entityId: d.period.id, summary: `Xuất Excel bảng lương ${code} (${rows.length} dòng)`, before: null, after: null });
  return { bytes, filename: `bang-luong-${code}.xlsx` };
}

export const PERIOD_RANGE = (p: Pick<PeriodRow, "startDate" | "endDate">) => `${formatDate(p.startDate)} – ${formatDate(p.endDate)}`;
