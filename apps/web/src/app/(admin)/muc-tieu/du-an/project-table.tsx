"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { PROJECT_STATUS_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ProjectRow } from "@/lib/data/projects";
import { formatDate } from "@/lib/domain/format";

const columns: ColumnDef<ProjectRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "name", header: "Dự án", meta: { label: "Dự án" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/muc-tieu/du-an/${r.id}`}>{r.name}</Link> },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" }, cell: ({ row: { original: r } }) => <Link className="hover:underline" href={`/khach-hang/${r.customerId}`}>{r.customerName}</Link> },
  { accessorKey: "serviceType", header: "Loại dịch vụ", meta: { label: "Loại dịch vụ" } },
  { accessorKey: "sites", header: "Mục tiêu", meta: { label: "Mục tiêu", numeric: true } },
  { accessorKey: "startDate", header: "Bắt đầu", meta: { label: "Bắt đầu" }, cell: ({ row }) => formatDate(row.original.startDate) },
  { accessorKey: "endDate", header: "Kết thúc", meta: { label: "Kết thúc" }, cell: ({ row }) => (row.original.endDate ? formatDate(row.original.endDate) : "Không thời hạn") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...PROJECT_STATUS_META[row.original.status]} /> },
];

export function ProjectTable({ rows }: { rows: ProjectRow[] }) {
  return <DataTable<ProjectRow> tableId="du-an" label="Danh sách dự án" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.code} ${r.name} ${r.customerName}`} searchPlaceholder="Tìm dự án, khách hàng"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(PROJECT_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
