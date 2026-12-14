"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { CUSTOMER_STATUS_META, PASS_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { CustomerRow } from "@/lib/data/customers";

const columns: ColumnDef<CustomerRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "name", header: "Khách hàng", meta: { label: "Khách hàng" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/khach-hang/${r.id}`}>{r.name}</Link> },
  { accessorKey: "taxCode", header: "Mã số thuế", meta: { label: "Mã số thuế" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.taxCode}</span> },
  { accessorKey: "branchId", header: "Chi nhánh phụ trách", meta: { label: "Chi nhánh phụ trách" }, cell: ({ row }) => row.original.branchName },
  { accessorKey: "activeProjects", header: "Dự án đang chạy", meta: { label: "Dự án đang chạy", numeric: true } },
  { accessorKey: "sites", header: "Mục tiêu", meta: { label: "Mục tiêu", numeric: true } },
  { id: "lastSurvey", accessorFn: (r) => (r.lastSurvey ? (r.lastSurvey.pass ? "pass" : "fail") : ""), header: "Khảo sát gần nhất", meta: { label: "Khảo sát gần nhất" }, cell: ({ row: { original: r } }) => (r.lastSurvey ? <StatusChip {...PASS_META[r.lastSurvey.pass ? "pass" : "fail"]} /> : "—") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...CUSTOMER_STATUS_META[row.original.status]} /> },
];

export function CustomerTable({ rows }: { rows: CustomerRow[] }) {
  const branches = [...new Map(rows.map((r) => [r.branchId, { value: r.branchId, label: r.branchName }])).values()];
  return <DataTable<CustomerRow> tableId="khach-hang" label="Danh sách khách hàng" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.code} ${r.name} ${r.taxCode}`} searchPlaceholder="Tìm khách hàng, mã số thuế"
    facets={[{ columnId: "branchId", title: "Chi nhánh", options: branches }, { columnId: "status", title: "Trạng thái", options: Object.entries(CUSTOMER_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
