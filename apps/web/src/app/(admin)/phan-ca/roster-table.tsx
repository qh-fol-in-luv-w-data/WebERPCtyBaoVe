"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { ROSTER_STATUS_META } from "@/components/shift/shift-status";
import type { RosterWeekRow } from "@/lib/data/rosters";

export function RosterTable({ rows, weekStart }: { rows: RosterWeekRow[]; weekStart: string }) {
  const columns: ColumnDef<RosterWeekRow, unknown>[] = [
    { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/phan-ca/${r.siteId}/${weekStart}`}>{r.siteName}</Link> },
    { accessorKey: "branchName", header: "Chi nhánh", meta: { label: "Chi nhánh" } },
    { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...ROSTER_STATUS_META[r.status]} /> },
    { accessorKey: "shifts", header: "Số ca", meta: { label: "Số ca", numeric: true } },
    { accessorKey: "errors", header: "Lỗi", meta: { label: "Lỗi", numeric: true }, cell: ({ row: { original: r } }) => (r.errors > 0 ? <span className="font-semibold text-destructive">{r.errors}</span> : "0") },
    { accessorKey: "warnings", header: "Cảnh báo", meta: { label: "Cảnh báo", numeric: true } },
    { accessorKey: "openAbsences", header: "Ca vắng chưa thay", meta: { label: "Ca vắng chưa thay", numeric: true } },
    { id: "mo-lich", header: "", meta: { label: "Mở lịch" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="text-sm font-medium text-accent-foreground hover:underline" href={`/phan-ca/${r.siteId}/${weekStart}`}>Mở lịch</Link> },
  ];
  return <DataTable<RosterWeekRow> tableId="phan-ca" label="Lịch trực theo mục tiêu" data={rows} columns={columns} getRowId={(r) => r.siteId} getSearchText={(r) => `${r.siteName} ${r.branchName}`} searchPlaceholder="Tìm mục tiêu"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(ROSTER_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
