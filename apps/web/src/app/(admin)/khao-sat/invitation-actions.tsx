"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { OutboxPreview } from "@/components/patterns/outbox-preview";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import type { InvitationRow } from "@/lib/data/surveys";
import { resendInvitationAction, revokeInvitationAction, runSchedulesAction } from "./actions";

export function InvitationActions({ row }: { row: InvitationRow }) {
  const router = useRouter();
  const done = (res: ActionResult<unknown>, message: string) => { if (res.ok) { toast.success(message); router.refresh(); } else toast.error(res.error); };
  const name = `${row.contactName}, ${row.projectName}`;
  return (
    <div className="flex justify-end gap-1">
      {row.message && <FormDialog title="Thư đã gửi" trigger={<Button size="sm" variant="ghost" aria-label={`Xem thư gửi ${name}`}>Xem thư</Button>}><OutboxPreview message={row.message} showLink={row.state === "sent" || row.state === "answered"} /></FormDialog>}
      {row.state !== "answered" && <ConfirmDialog title="Gửi lại khảo sát?" description={`Gửi link mới cho ${row.contactName}. Link cũ không dùng được nữa.`} confirmLabel="Gửi lại" trigger={<Button size="sm" variant="ghost" aria-label={`Gửi lại cho ${name}`}>Gửi lại</Button>}
        onConfirm={async () => done(await resendInvitationAction(row.id), "Đã gửi lại khảo sát")} />}
      {row.state === "sent" && <ConfirmDialog destructive title="Thu hồi link khảo sát?" description={`${row.contactName} không mở được link nữa.`} confirmLabel="Thu hồi" trigger={<Button size="sm" variant="ghost" aria-label={`Thu hồi link của ${name}`}>Thu hồi</Button>}
        onConfirm={async () => done(await revokeInvitationAction(row.id), "Đã thu hồi link khảo sát")} />}
    </div>
  );
}

export function RunSchedulesButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="outline" disabled={pending} onClick={() => start(async () => {
    const res = await runSchedulesAction();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(res.data.sent > 0 ? `Đã gửi ${res.data.sent} khảo sát` : "Không có khảo sát nào tới hạn gửi");
    router.refresh();
  })}>Chạy lịch gửi ngay</Button>;
}
