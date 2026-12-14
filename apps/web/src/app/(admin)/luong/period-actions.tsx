"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, CalendarPlus, Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/domain/format";
import type { MissingRate } from "@/lib/data/payroll";
import { addAdjustmentAction, calculatePeriodAction, createPeriodAction, lockPeriodAction, removeAdjustmentAction } from "./actions";

export function CreatePeriodButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button disabled={pending} onClick={() => start(async () => {
      const res = await createPeriodAction();
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(`Đã tạo kỳ ${res.data.code}`);
      router.push(`/luong/${res.data.code}`);
    })}><CalendarPlus aria-hidden className="size-4" />Tạo kỳ</Button>
  );
}

/** Tính lương; thiếu đơn giá thì mở hộp liệt kê nhân viên và ngày thiếu (L7) */
export function CalculateButton({ code, recalc }: { code: string; recalc: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [missing, setMissing] = useState<MissingRate[] | null>(null);
  return (
    <>
      <Button variant={recalc ? "outline" : "default"} disabled={pending} onClick={() => start(async () => {
        const res = await calculatePeriodAction(code);
        if (!res.ok) { toast.error(res.error); return; }
        if ("missingRates" in res.data) { setMissing(res.data.missingRates); return; }
        toast.success(`Đã tính ${res.data.payslips} phiếu lương`); router.refresh();
      })}><Calculator aria-hidden className="size-4" />{recalc ? "Tính lại" : "Tính lương"}</Button>
      <Dialog open={missing !== null} onOpenChange={(o) => { if (!o) setMissing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chưa tính được: {missing?.length ?? 0} nhân viên thiếu đơn giá</DialogTitle>
            <DialogDescription>Chưa lưu phiếu nào. Thêm đơn giá ở Cấu hình lương rồi tính lại.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-72 space-y-1 overflow-auto text-sm" data-testid="thieu-don-gia">
            {missing?.map((m) => <li key={m.employeeId}><span className="font-medium">{m.code} · {m.name}</span><span className="block text-xs text-muted-foreground">Ngày: {m.dates.map(formatDate).join(", ")}</span></li>)}
          </ul>
          <div className="flex justify-end"><Button asChild variant="outline"><Link href="/luong/cau-hinh">Mở Cấu hình lương</Link></Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function LockButton({ code, canLock, reason, description }: { code: string; canLock: boolean; reason: string; description: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!canLock) return <Button disabled title={reason}><Lock aria-hidden className="size-4" />Khóa kỳ</Button>;
  return (
    <ConfirmDialog title={`Khóa kỳ ${code}?`} description={description} confirmLabel="Khóa kỳ" destructive
      trigger={<Button disabled={pending}><Lock aria-hidden className="size-4" />Khóa kỳ</Button>}
      onConfirm={() => start(async () => {
        const res = await lockPeriodAction(code);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success(`Đã khóa kỳ ${code}`); router.refresh();
      })} />
  );
}

export function AdjustmentDialog({ code, employees, components, lockedPeriods = [] }: { code: string; employees: { value: string; label: string }[]; components: { value: string; label: string }[]; lockedPeriods?: string[] }) {
  return (
    <FormDialog title="Thêm điều chỉnh" description="Phụ cấp hoặc khấu trừ của kỳ này. Sửa sai của kỳ đã khóa cũng ghi ở đây." size="sheet"
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm điều chỉnh</Button>}>
      <SchemaForm schemaKey="adjustment" submitLabel="Lưu điều chỉnh" successMessage="Đã thêm điều chỉnh. Tính lại để cập nhật phiếu."
        action={(v) => addAdjustmentAction(code, v)}
        defaults={{ employeeId: "", componentId: components[0]?.value ?? "", amountVnd: "", note: "", sourcePeriodCode: "" }}
        fields={[
          { name: "employeeId", label: "Nhân viên", type: "select", required: true, span: 6, options: [{ value: "", label: "Chọn nhân viên" }, ...employees] },
          { name: "componentId", label: "Khoản", type: "select", required: true, span: 6, options: components },
          { name: "amountVnd", label: "Số tiền (đồng)", type: "number", required: true, inputMode: "numeric", hint: "Số nguyên dương, không dấu chấm" },
          ...(lockedPeriods.length > 0 ? [{ name: "sourcePeriodCode", label: "Sửa cho kỳ đã khóa", type: "select" as const, hint: "Chọn nếu bù trừ cho sai sót ở kỳ đã khóa.", options: [{ value: "", label: "Không (kỳ hiện tại)" }, ...lockedPeriods.map((c) => ({ value: c, label: `Kỳ ${c}` }))] }] : []),
          { name: "note", label: "Nội dung", type: "textarea", required: true },
        ]} />
    </FormDialog>
  );
}

export function RemoveAdjustmentButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog title="Xóa điều chỉnh?" description={`${label}. Tính lại để cập nhật phiếu.`} confirmLabel="Xóa" destructive
      trigger={<Button variant="ghost" size="sm" disabled={pending} aria-label={`Xóa điều chỉnh ${label}`}><Trash2 aria-hidden className="size-4" /></Button>}
      onConfirm={() => start(async () => {
        const res = await removeAdjustmentAction(id);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success("Đã xóa điều chỉnh"); router.refresh();
      })} />
  );
}
