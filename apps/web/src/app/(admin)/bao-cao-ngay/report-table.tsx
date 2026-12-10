"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { CircleCheck, Clock, Send } from "lucide-react";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { Tone } from "@/components/patterns/status-config";
import type { ReportRow } from "@/lib/data/reports";
import { formatDate, formatPercent } from "@/lib/domain/format";

const STATUS: Record<ReportRow["status"], { label: string; tone: Tone; icon: typeof Clock }> = {
  draft: { label: "Chờ duyệt", tone: "late", icon: Clock }, approved: { label: "Đã duyệt", tone: "on-time", icon: CircleCheck }, sent: { label: "Đã gửi KH", tone: "pending-sync", icon: Send },
};
const columns: ColumnDef<ReportRow, unknown>[] = [
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row }) => <Link className="font-medium hover:underline" href={`/bao-cao-ngay/${row.original.id}`}>{row.original.siteName}</Link> },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" } },
  { accessorKey: "reportDate", header: "Ngày", meta: { label: "Ngày" }, cell: ({ getValue }) => formatDate(String(getValue())) },
  { accessorKey: "compliancePct", header: "Tuân thủ", meta: { label: "Tuân thủ" }, cell: ({ getValue }) => <span className="tabular">{formatPercent(getValue() as number | null)}</span> },
  { accessorKey: "missed", header: "Bỏ sót", meta: { label: "Bỏ sót" }, cell: ({ getValue }) => <span className="tabular">{String(getValue())}</span> },
  { accessorKey: "incidents", header: "Sự cố", meta: { label: "Sự cố" }, cell: ({ getValue }) => <span className="tabular">{String(getValue())}</span> },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => { const s = STATUS[row.original.status]; return <StatusChip size="sm" tone={s.tone} icon={s.icon} label={s.label} />; } },
];

export function ReportTable({ rows }: { rows: ReportRow[] }) {
  return <DataTable<ReportRow> tableId="bao-cao-ngay" label="Danh sách báo cáo ngày" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.siteName} ${r.customerName}`} searchPlaceholder="Tìm mục tiêu, khách hàng"
    facets={[{ columnId: "status", title: "Trạng thái", options: (Object.keys(STATUS) as ReportRow["status"][]).map((s) => ({ value: s, label: STATUS[s].label })) }]} />;
}
