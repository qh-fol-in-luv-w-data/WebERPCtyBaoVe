"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/patterns/data-table";
import type { SiteRow } from "@/lib/data/sites";
import { formatPercent } from "@/lib/domain/format";
import { coverageNote } from "@/lib/domain/patrol";

const columns: ColumnDef<SiteRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
  { accessorKey: "name", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/muc-tieu/${row.original.id}`}>{row.original.name}</Link> },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" } },
  { accessorKey: "projectName", header: "Dự án", meta: { label: "Dự án" } },
  { accessorKey: "branchId", header: "Chi nhánh", meta: { label: "Chi nhánh" }, cell: ({ row }) => row.original.branchName },
  { accessorKey: "commanderName", header: "Chỉ huy", meta: { label: "Chỉ huy" } },
  { accessorKey: "pointCount", header: "Điểm tuần tra", meta: { label: "Điểm tuần tra", numeric: true }, cell: ({ getValue }) => <span className="tabular">{String(getValue())}</span> },
  { accessorKey: "compliance7d", header: "Tuân thủ 7 ngày", meta: { label: "Tuân thủ 7 ngày", numeric: true }, cell: ({ row }) => {
    const note = coverageNote(row.original.coverage7d);
    return <span className="tabular">{formatPercent(row.original.compliance7d)}{note && <span className="block text-xs text-muted-foreground">{note}</span>}</span>;
  } },
];

export function SiteTable({ rows }: { rows: SiteRow[] }) {
  const branches = [...new Map(rows.map((r) => [r.branchId, { value: r.branchId, label: r.branchName }])).values()];
  return <DataTable<SiteRow> tableId="muc-tieu" label="Danh sách mục tiêu" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.name} ${r.code} ${r.customerName}`} searchPlaceholder="Tìm mục tiêu, khách hàng" facets={[{ columnId: "branchId", title: "Chi nhánh", options: branches }]} />;
}
