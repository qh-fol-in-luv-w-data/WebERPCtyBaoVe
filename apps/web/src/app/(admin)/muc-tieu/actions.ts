"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { addPatrolPoint, addPatrolSchedule } from "@/lib/data/sites";

export async function addPatrolPointAction(siteId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addPatrolPoint(ctx, siteId, values));
  if (res.ok) revalidatePath(`/muc-tieu/${siteId}`);
  return res;
}
export async function addPatrolScheduleAction(siteId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addPatrolSchedule(ctx, siteId, values));
  if (res.ok) { revalidatePath(`/muc-tieu/${siteId}`); revalidatePath("/tuan-tra"); }
  return res;
}
