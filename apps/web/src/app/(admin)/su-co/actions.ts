"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { assignIncidentAction, reportIncident, resolveIncident } from "@/lib/data/incidents";

export async function reportIncidentAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => reportIncident(ctx, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function assignIncidentActionAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => assignIncidentAction(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function resolveIncidentAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => resolveIncident(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
