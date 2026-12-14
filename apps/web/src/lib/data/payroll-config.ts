import { payComponentSchema, payFormulaSchema, payRateSchema } from "@/lib/domain/dot3-schemas";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { evalFormula, FORMULA_VARIABLES, FormulaError, parseFormula } from "@/lib/domain/formula";
import { overlappingRates, pickRate } from "@/lib/domain/payroll";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ComponentKind, FormulaStatus, ID, ISODate, PayComponent, PayFormula, PayRateRecord } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, requirePerm } from "./guards";
import { lockedThrough } from "./payroll-guard";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const ASSUMPTION_NOTE = "Số liệu giả định, chờ kế toán xác nhận.";

export interface PayRateRow {
  id: ID; target: "employee" | "job_title"; employeeId: ID | null; employeeCode: string | null; label: string;
  hourlyRateVnd: number; effectiveFrom: ISODate; effectiveTo: ISODate | null; current: boolean; locked: boolean; createdByName: string;
}
export interface FormulaRow extends PayFormula { createdByName: string }
export interface ComponentRow extends PayComponent { usedCount: number }

const covers = (r: { effectiveFrom: ISODate; effectiveTo: ISODate | null }, d: ISODate) => r.effectiveFrom <= d && (r.effectiveTo === null || d <= r.effectiveTo);
const userName = (db: Db, id: ID) => db.users.find((u) => u.id === id)?.displayName ?? "";

function rateRow(db: Db, r: PayRateRecord, today: ISODate, through: ISODate | null): PayRateRow {
  const e = r.employeeId ? db.employees.find((x) => x.id === r.employeeId) : undefined;
  return {
    id: r.id, target: r.employeeId ? "employee" : "job_title", employeeId: r.employeeId, employeeCode: e?.code ?? null,
    label: e ? `${e.code} · ${e.fullName}` : (r.jobTitle ?? ""), hourlyRateVnd: r.hourlyRateVnd, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo,
    current: covers(r, today), locked: through !== null && r.effectiveFrom <= through, createdByName: userName(db, r.createdBy),
  };
}

/** Đơn giá, mới nhất trước (IA-8); lọc riêng người hoặc chức danh */
export function listPayRates(ctx: Ctx, filter: { target?: "employee" | "job_title" | "" } = {}): PayRateRow[] {
  requirePerm(ctx, "payroll.read");
  const today = toVnDate(ctx.now), through = lockedThrough(ctx.db);
  return ctx.db.payRates
    .filter((r) => !filter.target || (filter.target === "employee") === (r.employeeId !== null))
    .map((r) => rateRow(ctx.db, r, today, through))
    .sort((a, b) => a.label.localeCompare(b.label, "vi") || b.effectiveFrom.localeCompare(a.effectiveFrom));
}

/**
 * Thêm đơn giá (L1, L9). Không được chồng khoảng với đơn giá cùng đối tượng; riêng trường hợp đơn giá mới không có ngày kết thúc
 * và chỉ chồng lên một đơn giá đang để ngỏ bắt đầu sớm hơn thì đơn giá cũ tự đóng vào hôm trước ngày bắt đầu mới (đổi mốc).
 */
export function addPayRate(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; closed: ID | null }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const parsed = payRateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (v.target === "employee" && !db.employees.some((e) => e.id === v.employeeId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Không tìm thấy nhân viên" } };
  const through = lockedThrough(db);
  if (through !== null && v.effectiveFrom <= through) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { effectiveFrom: `Ngày bắt đầu phải sau ${formatDate(through)} (kỳ lương đã khóa)` } };
  }
  const cand = { employeeId: v.target === "employee" ? v.employeeId : null, jobTitle: v.target === "job_title" ? v.jobTitle : null, effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo };
  const overlaps = overlappingRates(db.payRates, cand);
  let closed: PayRateRecord | null = null;
  const only = overlaps[0];
  if (overlaps.length === 1 && only && v.effectiveTo === null && only.effectiveTo === null && only.effectiveFrom < v.effectiveFrom) {
    closed = db.payRates.find((r) => r.id === only.id) ?? null;
  } else if (overlaps.length) {
    const list = overlaps.map((r) => `${formatVnd(r.hourlyRateVnd)}/giờ từ ${formatDate(r.effectiveFrom)}${r.effectiveTo ? ` đến ${formatDate(r.effectiveTo)}` : ""}`).join("; ");
    return { ok: false, error: `Khoảng hiệu lực chồng với đơn giá: ${list}.`, fieldErrors: { effectiveFrom: "Khoảng hiệu lực chồng với đơn giá khác" } };
  }
  if (closed) {
    const before = { ...closed };
    closed.effectiveTo = addDays(v.effectiveFrom, -1);
    recordAudit(db, { userId: ctx.user.id, action: "pay_rate.close", entityType: "pay_rate", entityId: closed.id, summary: `Đóng đơn giá đến ${formatDate(closed.effectiveTo)}`, before, after: { ...closed } });
  }
  const rec: PayRateRecord = { id: nextId("pr"), ...cand, hourlyRateVnd: v.hourlyRateVnd, createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now) };
  db.payRates.push(rec);
  recordAudit(db, { userId: ctx.user.id, action: "pay_rate.create", entityType: "pay_rate", entityId: rec.id, summary: `Thêm đơn giá ${formatVnd(rec.hourlyRateVnd)}/giờ từ ${formatDate(rec.effectiveFrom)}`, before: null, after: rec });
  return { ok: true, data: { id: rec.id, closed: closed?.id ?? null } };
}

export function listFormulas(ctx: Ctx): FormulaRow[] {
  requirePerm(ctx, "payroll.read");
  const order: Record<FormulaStatus, number> = { active: 0, draft: 1, retired: 2 };
  return ctx.db.payFormulas.map((f) => ({ ...f, createdByName: userName(ctx.db, f.createdBy) }))
    .sort((a, b) => order[a.status] - order[b.status] || b.version - a.version);
}

/** Bản nháp mới của công thức LUONG_GIO, phiên bản kế tiếp (L4) */
export function createFormulaDraft(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; version: number }> {
  requirePerm(ctx, "payroll.manage");
  const parsed = payFormulaSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const code = "LUONG_GIO";
  const version = Math.max(0, ...db.payFormulas.filter((f) => f.code === code).map((f) => f.version)) + 1;
  const f: PayFormula = { id: nextId("pf"), code, name: parsed.data.name, version, expression: parsed.data.expression, status: "draft", effectiveFrom: null, createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now) };
  db.payFormulas.push(f);
  recordAudit(db, { userId: ctx.user.id, action: "formula.create", entityType: "pay_formula", entityId: f.id, summary: `Tạo bản nháp ${code} v${version}`, before: null, after: f });
  return { ok: true, data: { id: f.id, version } };
}

export type FormulaSample = Partial<Record<(typeof FORMULA_VARIABLES)[number], number>>;
export type FormulaTest = { ok: true; value: number } | { ok: false; error: string; pos: number };

/** Ô thử công thức: không ghi gì, trả kết quả làm tròn tới đồng hoặc lỗi kèm vị trí */
export function testFormula(expression: string, sample: FormulaSample): FormulaTest {
  try {
    const vars = Object.fromEntries(FORMULA_VARIABLES.map((k) => [k, Number.isFinite(sample[k]) ? sample[k]! : 0]));
    return { ok: true, value: Math.round(evalFormula(parseFormula(expression), vars)) };
  } catch (e) {
    if (e instanceof FormulaError) return { ok: false, error: e.message, pos: e.pos };
    if (e instanceof Error) return { ok: false, error: e.message, pos: 0 };
    throw e;
  }
}

/** Kích hoạt bản nháp: hiệu lực từ ngày đầu kỳ đang mở sớm nhất, bản đang dùng thành Ngừng dùng (L4) */
export function activateFormula(ctx: Ctx, id: ID): ActionResult<{ effectiveFrom: ISODate }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const f = db.payFormulas.find((x) => x.id === id);
  if (!f) throw new NotFoundError();
  if (f.status !== "draft") return { ok: false, error: "Chỉ kích hoạt được bản nháp." };
  const firstOpen = db.payrollPeriods.filter((p) => p.status !== "locked").map((p) => p.startDate).sort()[0];
  const through = lockedThrough(db);
  const effectiveFrom = firstOpen ?? (through ? addDays(through, 1) : toVnDate(ctx.now));
  for (const old of db.payFormulas.filter((x) => x.code === f.code && x.status === "active")) {
    old.status = "retired";
    recordAudit(db, { userId: ctx.user.id, action: "formula.retire", entityType: "pay_formula", entityId: old.id, summary: `Ngừng dùng ${old.code} v${old.version}`, before: { status: "active" }, after: { status: "retired" } });
  }
  Object.assign(f, { status: "active", effectiveFrom });
  recordAudit(db, { userId: ctx.user.id, action: "formula.activate", entityType: "pay_formula", entityId: f.id, summary: `Kích hoạt ${f.code} v${f.version} từ ${formatDate(effectiveFrom)}`, before: { status: "draft" }, after: { status: "active", effectiveFrom } });
  return { ok: true, data: { effectiveFrom } };
}

export function listComponents(ctx: Ctx): ComponentRow[] {
  requirePerm(ctx, "payroll.read");
  const order: Record<ComponentKind, number> = { earning: 0, allowance: 1, deduction: 2 };
  return ctx.db.payComponents.map((c) => ({ ...c, usedCount: ctx.db.payrollAdjustments.filter((a) => a.componentId === c.id).length }))
    .sort((a, b) => Number(b.active) - Number(a.active) || order[a.kind] - order[b.kind] || a.code.localeCompare(b.code));
}

export function addComponent(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "payroll.manage");
  const parsed = payComponentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  if (db.payComponents.some((c) => c.code === parsed.data.code)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã khoản đã có" } };
  const c: PayComponent = { id: nextId("pc"), ...parsed.data, active: true };
  db.payComponents.push(c);
  recordAudit(db, { userId: ctx.user.id, action: "pay_component.create", entityType: "pay_component", entityId: c.id, summary: `Thêm khoản ${c.code}`, before: null, after: c });
  return { ok: true, data: { id: c.id } };
}

export function setComponentActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
  requirePerm(ctx, "payroll.manage");
  const c = ctx.db.payComponents.find((x) => x.id === id);
  if (!c) throw new NotFoundError();
  if (c.kind === "earning") return { ok: false, error: "Khoản lương giờ công luôn dùng, không ngừng được." };
  if (c.active === active) return { ok: true, data: undefined };
  c.active = active;
  recordAudit(ctx.db, { userId: ctx.user.id, action: active ? "pay_component.activate" : "pay_component.deactivate", entityType: "pay_component", entityId: c.id, summary: `${active ? "Dùng lại" : "Ngừng dùng"} khoản ${c.code}`, before: { active: !active }, after: { active } });
  return { ok: true, data: undefined };
}

/** Đơn giá hiện hành và lịch sử cho hồ sơ nhân viên (tab Hợp đồng & đơn giá) */
export function ratesForEmployee(ctx: Ctx, employeeId: ID): { current: (PayRateRow & { source: "employee" | "job_title" }) | null; history: PayRateRow[] } {
  requirePerm(ctx, "payroll.read");
  assertEmployeeInScope(ctx, employeeId);
  const { db } = ctx;
  const e = db.employees.find((x) => x.id === employeeId)!;
  const today = toVnDate(ctx.now), through = lockedThrough(db);
  const picked = pickRate(db.payRates, e, today);
  const rec = picked ? db.payRates.find((r) => r.id === picked.id) : undefined;
  const history = db.payRates.filter((r) => r.employeeId === e.id || (r.employeeId === null && r.jobTitle === e.jobTitle))
    .map((r) => rateRow(db, r, today, through)).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || a.target.localeCompare(b.target));
  return { current: rec ? { ...rateRow(db, rec, today, through), source: rec.employeeId ? "employee" : "job_title" } : null, history };
}
