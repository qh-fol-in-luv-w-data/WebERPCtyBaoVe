"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { INCIDENT_STATUS_META, SEVERITY_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { IncidentRow } from "@/lib/data/incidents";
import { formatDateTime } from "@/lib/domain/format";

const columns: ColumnDef<IncidentRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-mono text-xs font-medium text-accent-foreground hover:underline" href={`/su-co/${r.id}`}>{r.code}</Link> },
  { accessorKey: "occurredAt", header: "Xảy ra lúc", meta: { label: "Xảy ra lúc" }, cell: ({ row }) => formatDateTime(row.original.occurredAt) },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "incidentType", header: "Loại", meta: { label: "Loại" } },
  { accessorKey: "description", header: "Nội dung", meta: { label: "Nội dung", wrap: true } },
  { accessorKey: "severity", header: "Mức độ", meta: { label: "Mức độ" }, cell: ({ row }) => <StatusChip {...SEVERITY_META[row.original.severity]} /> },
  { accessorKey: "openItems", header: "Việc còn mở", meta: { label: "Việc còn mở", numeric: true } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...INCIDENT_STATUS_META[row.original.status]} /> },
];
const options = (m: Record<string, { label: string }>) => Object.entries(m).map(([value, { label }]) => ({ value, label }));

export function IncidentTable({ rows }: { rows: IncidentRow[] }) {
  return <DataTable<IncidentRow> tableId="su-co" label="Danh sách sự cố" data={rows} columns={columns} getRowId={(r) => r.id}
    getSearchText={(r) => `${r.code} ${r.siteName} ${r.incidentType} ${r.description}`} searchPlaceholder="Tìm mã, mục tiêu, nội dung"
    facets={[{ columnId: "status", title: "Trạng thái", options: options(INCIDENT_STATUS_META) }, { columnId: "severity", title: "Mức độ", options: options(SEVERITY_META) }]} />;
}
