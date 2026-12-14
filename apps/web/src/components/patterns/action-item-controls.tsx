"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setActionItemStatusAction } from "@/app/actions/action-items";
import { Button } from "@/components/ui/button";
import type { ActionItemRow } from "@/lib/data/action-items";
import { allowedTransitions } from "@/lib/domain/action-item";
import { FormDialog } from "./form-dialog";
import { SchemaForm } from "./schema-form";

/** Nút chuyển trạng thái một việc. Tên nút kèm mã việc để trình đọc màn hình phân biệt được các dòng. */
export function ActionItemControls({ item }: { item: Pick<ActionItemRow, "id" | "code" | "title" | "status" | "canUpdate" | "canManage"> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!item.canUpdate) return null;
  const next = allowedTransitions(item.status, item.canManage ? "manage" : "update");
  const move = (status: "open" | "in_progress", done: string) => start(async () => {
    const res = await setActionItemStatusAction(item.id, { status, resolution: "" });
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(done);
    router.refresh();
  });
  const closed = item.status === "done" || item.status === "cancelled";
  return (
    <div className="no-print flex flex-wrap gap-1.5">
      {next.includes("in_progress") && <Button size="sm" variant="outline" disabled={pending} aria-label={`Bắt đầu ${item.code}`} onClick={() => move("in_progress", "Đã chuyển sang Đang xử lý")}>Bắt đầu</Button>}
      {next.includes("done") && (
        <FormDialog title="Hoàn thành việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="outline" aria-label={`Hoàn thành ${item.code}`}>Hoàn thành</Button>}>
          <SchemaForm schemaKey="actionDone" fields={[{ name: "resolution", label: "Kết quả xử lý", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "done" })} submitLabel="Hoàn thành" successMessage="Đã hoàn thành việc" />
        </FormDialog>
      )}
      {next.includes("cancelled") && (
        <FormDialog title="Hủy việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="ghost" aria-label={`Hủy việc ${item.code}`}>Hủy việc</Button>}>
          <SchemaForm schemaKey="actionCancel" fields={[{ name: "resolution", label: "Lý do hủy", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "cancelled" })} submitLabel="Hủy việc" successMessage="Đã hủy việc" />
        </FormDialog>
      )}
      {closed && next.includes("open") && <Button size="sm" variant="ghost" disabled={pending} aria-label={`Mở lại ${item.code}`} onClick={() => move("open", "Đã mở lại việc")}>Mở lại</Button>}
    </div>
  );
}
