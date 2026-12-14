"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { reassignActionItemAction, setActionItemStatusAction } from "@/app/actions/action-items";
import { Button } from "@/components/ui/button";
import type { ActionItemRow } from "@/lib/data/action-items";
import { FormDialog } from "./form-dialog";
import { SchemaForm } from "./schema-form";

/** Nút chuyển trạng thái một việc. Tên nút kèm mã việc để trình đọc màn hình phân biệt được các dòng. */
export function ActionItemControls({ item }: { item: Pick<ActionItemRow, "id" | "code" | "title" | "status" | "next" | "assignees" | "assigneeUserId" | "dueDate"> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { next } = item;
  if (next.length === 0) return null;
  const reviewing = item.status === "pending_confirm";
  const move = (status: "open" | "in_progress" | "done", done: string) => start(async () => {
    const res = await setActionItemStatusAction(item.id, { status, resolution: "" });
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(done);
    router.refresh();
  });
  const closed = item.status === "done" || item.status === "cancelled";
  return (
    <div className="no-print flex flex-wrap gap-1.5">
      {!reviewing && next.includes("in_progress") && <Button size="sm" variant="outline" disabled={pending} aria-label={`Bắt đầu ${item.code}`} onClick={() => move("in_progress", "Đã chuyển sang Đang xử lý")}>Bắt đầu</Button>}
      {reviewing && next.includes("done") && <Button size="sm" variant="outline" disabled={pending} aria-label={`Xác nhận ${item.code}`} onClick={() => move("done", "Đã xác nhận việc xong")}>Xác nhận</Button>}
      {reviewing && next.includes("in_progress") && (
        <FormDialog title="Trả lại việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="outline" aria-label={`Trả lại ${item.code}`}>Trả lại</Button>}>
          <SchemaForm schemaKey="actionReturn" fields={[{ name: "resolution", label: "Lý do trả lại", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "in_progress" })} submitLabel="Trả lại" successMessage="Đã trả việc về Đang xử lý" />
        </FormDialog>
      )}
      {next.includes("pending_confirm") && (
        <FormDialog title="Báo xong" description={`${item.code} · ${item.title}. Quản lý xác nhận thì việc mới đóng.`} trigger={<Button size="sm" variant="outline" aria-label={`Báo xong ${item.code}`}>Báo xong</Button>}>
          <SchemaForm schemaKey="actionDone" fields={[{ name: "resolution", label: "Kết quả xử lý", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "pending_confirm" })} submitLabel="Báo xong" successMessage="Đã báo xong, chờ quản lý xác nhận" />
        </FormDialog>
      )}
      {!reviewing && next.includes("done") && (
        <FormDialog title="Hoàn thành việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="outline" aria-label={`Hoàn thành ${item.code}`}>Hoàn thành</Button>}>
          <SchemaForm schemaKey="actionDone" fields={[{ name: "resolution", label: "Kết quả xử lý", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "done" })} submitLabel="Hoàn thành" successMessage="Đã hoàn thành việc" />
        </FormDialog>
      )}
      {item.assignees.length > 0 && (
        <FormDialog title="Giao lại việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="ghost" aria-label={`Giao lại ${item.code}`}>Giao lại</Button>}>
          <SchemaForm schemaKey="reassign" defaults={{ assigneeUserId: item.assigneeUserId, dueDate: item.dueDate }} action={reassignActionItemAction.bind(null, item.id)} submitLabel="Giao lại" successMessage="Đã giao lại việc"
            fields={[{ name: "assigneeUserId", label: "Người xử lý", type: "select", required: true, options: item.assignees }, { name: "dueDate", label: "Hạn xử lý", type: "date", required: true }]} />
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
