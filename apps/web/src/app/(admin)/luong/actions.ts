"use server";
import { revalidatePath } from "next/cache";
import { getCtx } from "@/lib/data/context";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { addAdjustment, calculatePeriod, createPeriod, lockPeriod, removeAdjustment } from "@/lib/data/payroll";
import { activateFormula, addComponent, addPayRate, createFormulaDraft, setComponentActive, testFormula, type FormulaSample, type FormulaTest } from "@/lib/data/payroll-config";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createPeriodAction() { return done(await withCtx((ctx) => createPeriod(ctx))); }
export async function calculatePeriodAction(code: string) { return done(await withCtx((ctx) => calculatePeriod(ctx, code))); }
export async function lockPeriodAction(code: string) { return done(await withCtx((ctx) => lockPeriod(ctx, code))); }
export async function addAdjustmentAction(code: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => addAdjustment(ctx, code, values))); }
export async function removeAdjustmentAction(id: string) { return done(await withCtx((ctx) => removeAdjustment(ctx, id))); }
export async function addPayRateAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => addPayRate(ctx, values))); }
export async function createFormulaDraftAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => createFormulaDraft(ctx, values))); }
export async function activateFormulaAction(id: string) { return done(await withCtx((ctx) => activateFormula(ctx, id))); }
export async function addComponentAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => addComponent(ctx, values))); }
export async function setComponentActiveAction(id: string, active: boolean) { return done(await withCtx((ctx) => setComponentActive(ctx, id, active))); }
/** Ô thử công thức: chỉ đọc, nhưng vẫn đòi quyền xem lương */
export async function testFormulaAction(expression: string, sample: FormulaSample): Promise<FormulaTest> {
  await getCtx("payroll.read");
  return testFormula(String(expression).slice(0, 600), sample);
}
