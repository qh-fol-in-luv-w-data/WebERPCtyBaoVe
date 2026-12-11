"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { focusSectionHeading } from "@/components/patterns/section-card";
import { removeDocumentAction } from "../actions";

export function DeleteDocumentButton({ employeeId, documentId, label }: { employeeId: string; documentId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" className="size-7" disabled={pending} aria-label={`Xóa ${label}`}><Trash2 aria-hidden className="size-4" /></Button>}
      title={`Xóa ${label}?`} description="Giấy tờ sẽ bị gỡ khỏi hồ sơ và điều kiện tuân thủ được tính lại. Thao tác được ghi vào audit log." confirmLabel="Xóa giấy tờ" destructive
      onConfirm={() => start(async () => {
        const res = await removeDocumentAction(employeeId, documentId);
        if (res.ok) { toast.success(`Đã xóa ${label}`); focusSectionHeading("giay-to-dinh-kem"); router.refresh(); } else toast.error(res.error);
      })} />
  );
}
