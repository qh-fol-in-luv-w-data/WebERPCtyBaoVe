"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { recordProfileExport } from "@/lib/data/profiles";

export async function recordProfileExportAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => recordProfileExport(ctx, values));
  if (res.ok) for (const id of (values.employeeIds as string[]) ?? []) revalidatePath(`/nhan-su/${id}`);
  return res;
}
