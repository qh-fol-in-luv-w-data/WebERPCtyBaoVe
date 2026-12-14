"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { reviewWeeklyReport, updateWeeklyTemplate } from "@/lib/data/weekly-reports";

export async function reviewWeeklyReportAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => reviewWeeklyReport(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function updateWeeklyTemplateAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => updateWeeklyTemplate(ctx, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
