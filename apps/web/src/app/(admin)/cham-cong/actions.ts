"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { approvePay, approveTime, editTimes, getAttendance, recordManual, rejectRecords, returnToTime } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
/** Chi tiết kèm lịch sử thao tác, tải khi mở bản ghi */
export async function attendanceDetailAction(id: string) { return withCtx((ctx) => ({ ok: true, data: getAttendance(ctx, id) })); }
export async function recordManualAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => recordManual(ctx, values))); }
export async function editTimesAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => editTimes(ctx, id, values))); }
export async function approveTimeAction(ids: string[]) { return done(await withCtx((ctx) => approveTime(ctx, ids))); }
export async function approvePayAction(ids: string[]) { return done(await withCtx((ctx) => approvePay(ctx, ids))); }
export async function rejectAction(ids: string[], values: Record<string, unknown>) { return done(await withCtx((ctx) => rejectRecords(ctx, ids, values))); }
export async function returnAction(ids: string[], values: Record<string, unknown>) { return done(await withCtx((ctx) => returnToTime(ctx, ids, values))); }
