"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { assignReplacement, autoScheduleWeek, copyPreviousWeek, deleteStaffing, endStaffing, markAbsent, publishRoster, removeAssignment, replacementCandidates, saveAssignment, saveStaffing } from "@/lib/data/rosters";
import { decideLeave, decideSwap } from "@/lib/data/shift-requests";
import type { ReplacementCandidate } from "@/lib/domain/shift";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });

export async function saveAssignmentAction(siteId: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => saveAssignment(ctx, siteId, values)));
}
export async function removeAssignmentAction(id: string) {
  return done(await withCtx((ctx) => removeAssignment(ctx, id)));
}
export async function copyPreviousWeekAction(siteId: string, weekStart: string) {
  return done(await withCtx((ctx) => copyPreviousWeek(ctx, siteId, weekStart)));
}
export async function autoScheduleWeekAction(siteId: string, weekStart: string) {
  return done(await withCtx((ctx) => autoScheduleWeek(ctx, siteId, weekStart)));
}
export async function publishRosterAction(rosterId: string, acceptWarnings: boolean) {
  return done(await withCtx((ctx) => publishRoster(ctx, rosterId, { acceptWarnings })));
}
export async function markAbsentAction(id: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => markAbsent(ctx, id, String(values.note ?? ""))));
}
export async function replacementCandidatesAction(id: string): Promise<ActionResult<ReplacementCandidate[]>> {
  return withCtx((ctx) => ok(replacementCandidates(ctx, id)));
}
export async function assignReplacementAction(id: string, employeeId: string) {
  return done(await withCtx((ctx) => assignReplacement(ctx, id, employeeId)));
}
export async function saveStaffingAction(siteId: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => saveStaffing(ctx, siteId, values)));
}
export async function endStaffingAction(id: string, effectiveTo: string) {
  return done(await withCtx((ctx) => endStaffing(ctx, id, { effectiveTo })));
}
export async function deleteStaffingAction(id: string) {
  return done(await withCtx((ctx) => deleteStaffing(ctx, id)));
}
export async function decideLeaveAction(id: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => decideLeave(ctx, id, values)));
}
export async function decideSwapAction(id: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => decideSwap(ctx, id, values)));
}
