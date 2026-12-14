"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/data/errors";

/** Nút từ chối / trả lại: bắt buộc ghi lý do (luật C8) */
export function ReasonButton({ label, title, field, run, onDone }: { label: string; title: string; field: string; run: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; onDone: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setReason(""); setError(undefined); } }}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{label}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Người chấm công sẽ thấy ghi chú này.</DialogDescription></DialogHeader>
        <Field label={field} htmlFor="ly-do-lo" required error={error}><Textarea id="ly-do-lo" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={pending} onClick={() => start(async () => {
            const res = await run({ reason });
            if (!res.ok) { setError(res.fieldErrors?.reason ?? res.error); return; }
            toast.success("Đã cập nhật"); setReason(""); setError(undefined); setOpen(false); onDone(); router.refresh();
          })}>{label}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
