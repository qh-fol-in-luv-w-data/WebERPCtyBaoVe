"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { addConduct, addQualification, createEmployee, INVALID_SECTION_MESSAGE, isSectionKey, removeDocument, updateEmployeeSection, updateQualification } from "@/lib/data/employees";
import type { SectionKey } from "@/lib/domain/employee-schema";

const refresh = (id?: string) => { revalidatePath("/nhan-su"); if (id) revalidatePath(`/nhan-su/${id}`); };

export async function createEmployeeAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => createEmployee(ctx, values));
  if (res.ok) refresh(res.data.id);
  return res;
}
export async function saveSectionAction(employeeId: string, section: SectionKey, values: Record<string, unknown>) {
  if (!isSectionKey(section)) return { ok: false as const, error: INVALID_SECTION_MESSAGE };
  const res = await withCtx((ctx) => updateEmployeeSection(ctx, employeeId, section, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function addQualificationAction(employeeId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addQualification(ctx, employeeId, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function updateQualificationAction(employeeId: string, qualificationId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => updateQualification(ctx, employeeId, qualificationId, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function addConductAction(employeeId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addConduct(ctx, employeeId, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function removeDocumentAction(employeeId: string, documentId: string) {
  const res = await withCtx((ctx) => removeDocument(ctx, employeeId, documentId));
  if (res.ok) refresh(employeeId);
  return res;
}
