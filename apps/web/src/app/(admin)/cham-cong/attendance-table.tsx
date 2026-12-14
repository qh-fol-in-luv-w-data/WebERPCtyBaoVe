"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { DataTable } from "@/components/patterns/data-table";
import { Field } from "@/components/patterns/field";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { EXCEPTION_LABEL, type AttendanceRow } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";
import { formatDate, formatTime } from "@/lib/domain/format";
import { approvePayAction, approveTimeAction, rejectAction, returnAction } from "./actions";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL } from "./attendance-status";
import { RecordSheet } from "./record-sheet";

const columns: ColumnDef<AttendanceRow, unknown>[] = [
  { accessorKey: "employeeName", header: "Nhân viên", meta: { label: "Nhân viên" }, enableHiding: false, cell: ({ row: { original: r } }) => <span><span className="block font-medium">{r.employeeName}</span><span className="text-xs text-muted-foreground">{r.employeeCode}</span></span> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "workDate", header: "Ngày", meta: { label: "Ngày" }, cell: ({ row: { original: r } }) => formatDate(r.workDate) },
  { accessorKey: "shiftLabel", header: "Ca", meta: { label: "Ca" }, cell: ({ row: { original: r } }) => r.shiftLabel ?? "Không gắn ca" },
  { id: "gio", header: "Vào – ra", meta: { label: "Vào – ra" }, cell: ({ row: { original: r } }) => <span className="tabular-nums">{formatTime(r.checkInAt)} – {r.checkOutAt ? formatTime(r.checkOutAt) : "…"}</span> },
  { accessorKey: "totalMinutes", header: "Giờ công", meta: { label: "Giờ công", numeric: true }, cell: ({ row: { original: r } }) => hoursLabel(r.totalMinutes) },
  { accessorKey: "method", header: "Cách chấm", meta: { label: "Cách chấm" }, cell: ({ row: { original: r } }) => METHOD_LABEL[r.method] },
  { id: "ngoai-le", header: "Ngoại lệ", meta: { label: "Ngoại lệ" }, cell: ({ row: { original: r } }) => (r.exceptions.length ? <span className="whitespace-normal text-status-late-fg">{r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ")}</span> : "—") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...ATTENDANCE_STATUS_META[r.status]} /> },
];

function ReasonButton({ label, title, field, run, onDone }: { label: string; title: string; field: string; run: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; onDone: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{label}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Người chấm công sẽ thấy ghi chú này.</DialogDescription></DialogHeader>
        <Field label={field} htmlFor="ly-do-lo" required error={error}><Textarea id="ly-do-lo" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={pending} onClick={() => start(async () => {
            const res = await run({ reason });
            if (!res.ok) { setError(res.fieldErrors?.reason ?? res.error); return; }
            toast.success("Đã cập nhật"); setOpen(false); onDone(); router.refresh();
          })}>{label}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AttendanceTable({ rows, can }: { rows: AttendanceRow[]; can: { record: boolean; approveTime: boolean; approvePay: boolean } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const step = (run: () => Promise<ActionResult<{ count: number }>>, clear: () => void) => start(async () => {
    const res = await run();
    if (!res.ok) { toast.error(res.error, { duration: 10_000 }); return; }
    toast.success(`Đã cập nhật ${res.data.count} bản`); clear(); router.refresh();
  });
  const bulk = can.approveTime || can.approvePay;
  return (
    <DataTable<AttendanceRow> tableId="cham-cong" label="Bản chấm công" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.employeeName} ${r.employeeCode} ${r.siteName}`}
      searchPlaceholder="Tìm nhân viên, mục tiêu" previewTitle={(r) => `${r.employeeName} · ${formatDate(r.workDate)}`} renderPreview={(r) => <RecordSheet row={r} canEdit={can.record} />}
      facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(ATTENDANCE_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]}
      bulkActions={bulk ? (sel, clear) => {
        const ids = sel.map((r) => r.id);
        return (<>
          {can.approveTime && <Button size="sm" disabled={pending} onClick={() => step(() => approveTimeAction(ids), clear)}>Duyệt công</Button>}
          {can.approvePay && <Button size="sm" disabled={pending} onClick={() => step(() => approvePayAction(ids), clear)}>Duyệt lương</Button>}
          {can.approveTime && <ReasonButton label="Từ chối" title={`Từ chối ${ids.length} bản chấm công`} field="Lý do từ chối" run={(v) => rejectAction(ids, v)} onDone={clear} />}
          {can.approvePay && <ReasonButton label="Trả lại" title={`Trả lại ${ids.length} bản về bước duyệt công`} field="Chỗ cần kiểm lại" run={(v) => returnAction(ids, v)} onDone={clear} />}
        </>);
      } : undefined} />
  );
}
