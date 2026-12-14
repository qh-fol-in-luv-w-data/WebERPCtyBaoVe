"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { createActionItem, reassignActionItem, setActionItemStatus } from "@/lib/data/action-items";

// Việc cần xử lý hiện ở nhiều màn (sự cố, báo cáo tuần, khảo sát, mục tiêu, app) nên làm mới toàn bộ layout
export async function setActionItemStatusAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => setActionItemStatus(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function reassignActionItemAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => reassignActionItem(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
/** "Thêm việc" không gắn nguồn: form có thêm ô mục tiêu */
export async function createManualActionItemAction(values: Record<string, unknown>) {
  const { siteId, ...rest } = values;
  if (typeof siteId !== "string" || !siteId) return { ok: false as const, error: "Chọn mục tiêu", fieldErrors: { siteId: "Chọn mục tiêu" } };
  const res = await withCtx((ctx) => createActionItem(ctx, rest, { siteId, sourceType: "manual" }));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
