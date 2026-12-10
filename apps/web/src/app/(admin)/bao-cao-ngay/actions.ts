"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { approveDailyReport, createReportLink, revokeReportLink } from "@/lib/data/reports";

const refresh = (id: string) => { revalidatePath("/bao-cao-ngay"); revalidatePath(`/bao-cao-ngay/${id}`); };

export async function approveReportAction(reportId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => approveDailyReport(ctx, reportId, values));
  if (res.ok) refresh(reportId);
  return res;
}
export async function createReportLinkAction(reportId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => createReportLink(ctx, reportId, values));
  if (res.ok) refresh(reportId);
  return res;
}
export async function revokeReportLinkAction(reportId: string, linkId: string) {
  const res = await withCtx((ctx) => revokeReportLink(ctx, reportId, linkId));
  if (res.ok) refresh(reportId);
  return res;
}
