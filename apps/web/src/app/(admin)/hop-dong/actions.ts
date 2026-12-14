"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { acknowledgeReminder } from "@/lib/data/contract-reminders";
import { approveTemplate, generateDocument, saveTemplateDraft, updateDraftDocument } from "@/lib/data/contract-templates";
import { approveDocument, saveServiceContract, setServiceContractStatus } from "@/lib/data/contracts";
import type { ActionResult } from "@/lib/data/errors";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function saveServiceContractAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => saveServiceContract(ctx, values))); }
export async function updateServiceContractAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => saveServiceContract(ctx, values, String(id)))); }
export async function setServiceContractStatusAction(id: string, status: "active" | "terminated") {
  return done(await withCtx((ctx) => setServiceContractStatus(ctx, String(id), status === "terminated" ? "terminated" : "active")));
}
export async function approveDocumentAction(id: string) { return done(await withCtx((ctx) => approveDocument(ctx, String(id)))); }
export async function saveTemplateAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => saveTemplateDraft(ctx, values))); }
export async function editTemplateAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => saveTemplateDraft(ctx, values, String(id)))); }
export async function approveTemplateAction(id: string) { return done(await withCtx((ctx) => approveTemplate(ctx, String(id)))); }
export async function generateDocumentAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => generateDocument(ctx, values))); }
export async function updateDraftDocumentAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => updateDraftDocument(ctx, String(id), values))); }
export async function acknowledgeReminderAction(id: string) { return done(await withCtx((ctx) => acknowledgeReminder(ctx, String(id)))); }
