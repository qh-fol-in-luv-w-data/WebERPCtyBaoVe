"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { EXCEPTION_LABEL, type AttendanceRow } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";
import { formatDate, formatTime } from "@/lib/domain/format";
import { approvePayAction, approveTimeAction, rejectAction, returnAction } from "./actions";
import { ATTENDANCE_STATUS_META, hoursLabel, MINUTE_GROUPS } from "./attendance-status";
import { ReasonButton } from "./reason-button";
import { RecordSheet } from "./record-sheet";

const columns: ColumnDef<AttendanceRow, unknown>[] = [
  { accessorKey: "employeeName", header: "Nhân viên", meta: { label: "Nhân viên" }, enableHiding: false, cell: ({ row: { original: r } }) => <span><span className="block font-medium">{r.employeeName}</span><span className="text-xs text-muted-foreground">{r.employeeCode}</span></span> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "workDate", header: "Ngày", meta: { label: "Ngày" }, cell: ({ row: { original: r } }) => formatDate(r.workDate) },
  { accessorKey: "shiftLabel", header: "Ca", meta: { label: "Ca" }, cell: ({ row: { original: r } }) => r.shiftLabel ?? "Không gắn ca" },
  { id: "gio", header: "Vào – ra", meta: { label: "Vào – ra" }, cell: ({ row: { original: r } }) => <span className="tabular-nums">{formatTime(r.checkInAt)} – {r.checkOutAt ? formatTime(r.checkOutAt) : "…"}</span> },
  ...MINUTE_GROUPS.map(({ key, label }): ColumnDef<AttendanceRow, unknown> => ({
    id: `gio-${key}`, accessorFn: (r) => r.minutes[key], header: `Giờ ${label.toLowerCase()}`, meta: { label: `Giờ ${label.toLowerCase()}`, numeric: true },
    cell: ({ row: { original: r } }) => (r.minutes[key] > 0 ? hoursLabel(r.minutes[key]) : <span className="text-muted-foreground">—</span>),
  })),
  { id: "ngoai-le", header: "Ngoại lệ", meta: { label: "Ngoại lệ" }, cell: ({ row: { original: r } }) => (r.exceptions.length ? <span className="whitespace-normal text-warning-fg">{r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ")}</span> : "—") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...ATTENDANCE_STATUS_META[r.status]} /> },
];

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
      searchPlaceholder="Tìm nhân viên, mục tiêu" previewTitle={(r) => `${r.employeeName} · ${formatDate(r.workDate)}`} renderPreview={(r) => <RecordSheet key={r.id} row={r} can={can} />}
      facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(ATTENDANCE_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]}
      bulkActions={bulk ? (sel, clear) => {
        const ids = sel.map((r) => r.id);
        return (<>
          {can.approveTime && <Button size="sm" variant="outline" disabled={pending} onClick={() => step(() => approveTimeAction(ids), clear)}>Duyệt công</Button>}
          {can.approvePay && <Button size="sm" variant="outline" disabled={pending} onClick={() => step(() => approvePayAction(ids), clear)}>Duyệt lương</Button>}
          {(can.approveTime || can.approvePay) && <ReasonButton label="Từ chối" title={`Từ chối ${ids.length} bản chấm công`} field="Lý do từ chối" run={(v) => rejectAction(ids, v)} onDone={clear} />}
          {can.approvePay && <ReasonButton label="Trả lại" title={`Trả lại ${ids.length} bản về bước duyệt công`} field="Chỗ cần kiểm lại" run={(v) => returnAction(ids, v)} onDone={clear} />}
        </>);
      } : undefined} />
  );
}
