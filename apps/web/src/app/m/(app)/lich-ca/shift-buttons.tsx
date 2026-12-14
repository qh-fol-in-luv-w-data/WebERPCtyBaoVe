"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Button } from "@/components/ui/button";
import { cancelLeaveAction, respondSwapAction } from "./actions";

/** Người nhận đồng ý hoặc từ chối ca được nhường */
export function SwapResponse({ id, from }: { id: string; from: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (accept: boolean) => start(async () => {
    const res = await respondSwapAction(id, accept);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(accept ? "Đã nhận ca. Chờ chỉ huy duyệt." : "Đã từ chối nhận ca."); router.refresh();
  });
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button className="h-12" disabled={pending} onClick={() => go(true)} aria-label={`Nhận ca của ${from}`}>Nhận ca</Button>
      <Button className="h-12" variant="outline" disabled={pending} onClick={() => go(false)} aria-label={`Không nhận ca của ${from}`}>Không nhận</Button>
    </div>
  );
}

export function CancelLeaveButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog title="Hủy đơn nghỉ?" description="Đơn chưa được duyệt sẽ bị hủy. Muốn nghỉ thì gửi đơn mới." confirmLabel="Hủy đơn" destructive buttonClassName="h-12"
      trigger={<Button variant="outline" className="h-12" disabled={pending}>Hủy đơn</Button>}
      onConfirm={() => start(async () => {
        const res = await cancelLeaveAction(id);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success("Đã hủy đơn nghỉ"); router.refresh();
      })} />
  );
}
