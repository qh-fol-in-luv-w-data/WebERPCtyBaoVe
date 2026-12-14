"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { createSchedule, resendInvitation, revokeInvitation, runSchedulesNow, saveTemplate, setScheduleActive } from "@/lib/data/surveys";
import type { Ctx } from "@/lib/data/types";

type Values = Record<string, unknown>;
async function run<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const res = await withCtx(fn);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function runSchedulesAction() { return run((ctx) => runSchedulesNow(ctx)); }
export async function createScheduleAction(v: Values) { return run((ctx) => createSchedule(ctx, v)); }
export async function setScheduleActiveAction(id: string, active: boolean) { return run((ctx) => setScheduleActive(ctx, id, active)); }
export async function saveTemplateAction(id: string | null, v: Values) { return run((ctx) => saveTemplate(ctx, id, v)); }
export async function revokeInvitationAction(id: string) { return run((ctx) => revokeInvitation(ctx, id)); }
export async function resendInvitationAction(id: string) { return run((ctx) => resendInvitation(ctx, id)); }
