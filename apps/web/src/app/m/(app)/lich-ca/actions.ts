"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { checkIn, checkOut } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";
import { cancelLeave, requestLeave, requestSwap, respondSwap } from "@/lib/data/shift-requests";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function requestLeaveAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => requestLeave(ctx, values))); }
export async function cancelLeaveAction(id: string) { return done(await withCtx((ctx) => cancelLeave(ctx, id))); }
export async function requestSwapAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => requestSwap(ctx, values))); }
export async function respondSwapAction(id: string, accept: boolean) { return done(await withCtx((ctx) => respondSwap(ctx, id, accept))); }
/** Vào/ra ca: giờ lấy theo máy chủ (luật C4), không gửi giờ từ máy */
export async function checkInAction() { return done(await withCtx((ctx) => { const r = checkIn(ctx); return r.ok ? { ok: true as const, data: { at: r.data.checkInAt } } : r; })); }
export async function checkOutAction() { return done(await withCtx((ctx) => { const r = checkOut(ctx); return r.ok ? { ok: true as const, data: { at: r.data.checkOutAt ?? "" } } : r; })); }
