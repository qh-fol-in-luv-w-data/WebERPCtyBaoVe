"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { resetUserPassword } from "@/lib/data/auth";
import { addHoliday, removeHoliday, saveBranch, saveShiftTemplate, setBranchActive, setShiftTemplateActive, updateCompany } from "@/lib/data/settings";
import { createUser, setUserLocked, updateUser } from "@/lib/data/users";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createUserAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => createUser(ctx, values))); }
export async function updateUserAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => updateUser(ctx, String(id), values))); }
export async function setUserLockedAction(id: string, locked: boolean) { return done(await withCtx((ctx) => setUserLocked(ctx, String(id), locked === true))); }
export async function resetUserPasswordAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => resetUserPassword(ctx, String(id), values))); }

export async function updateCompanyAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => updateCompany(ctx, values))); }
export async function saveBranchAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => saveBranch(ctx, String(id), values))); }
export async function setBranchActiveAction(id: string, active: boolean) { return done(await withCtx((ctx) => setBranchActive(ctx, String(id), active === true))); }
export async function addHolidayAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => addHoliday(ctx, values))); }
export async function removeHolidayAction(date: string) { return done(await withCtx((ctx) => removeHoliday(ctx, String(date)))); }
export async function saveShiftTemplateAction(values: Record<string, unknown>, id?: string) { return done(await withCtx((ctx) => saveShiftTemplate(ctx, values, id ? String(id) : undefined))); }
export async function setShiftTemplateActiveAction(id: string, active: boolean) { return done(await withCtx((ctx) => setShiftTemplateActive(ctx, String(id), active === true))); }
