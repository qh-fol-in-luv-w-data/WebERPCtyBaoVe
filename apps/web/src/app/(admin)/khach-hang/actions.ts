"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { addContact, createCustomer, createSite, toggleContactFlag, updateCustomerLegal } from "@/lib/data/customers";
import type { ActionResult } from "@/lib/data/errors";
import { createProject, endProject } from "@/lib/data/projects";
import type { Ctx } from "@/lib/data/types";

type Values = Record<string, unknown>;
async function run<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const res = await withCtx(fn);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createCustomerAction(v: Values) { return run((ctx) => createCustomer(ctx, v)); }
export async function updateCustomerLegalAction(id: string, v: Values) { return run((ctx) => updateCustomerLegal(ctx, id, v)); }
export async function addContactAction(id: string, v: Values) { return run((ctx) => addContact(ctx, id, v)); }
export async function toggleContactFlagAction(id: string, contactId: string, flag: "receiveDailyReport" | "receiveSurvey") { return run((ctx) => toggleContactFlag(ctx, id, contactId, flag)); }
export async function createSiteAction(id: string, v: Values) { return run((ctx) => createSite(ctx, id, v)); }
export async function createProjectAction(id: string, v: Values) { return run((ctx) => createProject(ctx, id, v)); }
export async function endProjectAction(id: string) { return run((ctx) => endProject(ctx, id)); }
