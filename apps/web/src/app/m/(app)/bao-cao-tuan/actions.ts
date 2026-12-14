"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { saveWeeklyDraft, submitWeeklyReport } from "@/lib/data/weekly-reports";
import type { WeeklyFormInput } from "@/lib/domain/weekly-schema";

export async function saveWeeklyDraftAction(weekStart: string, values: WeeklyFormInput) {
  const res = await withCtx((ctx) => saveWeeklyDraft(ctx, weekStart, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function submitWeeklyReportAction(weekStart: string, values: WeeklyFormInput) {
  const res = await withCtx((ctx) => submitWeeklyReport(ctx, weekStart, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
