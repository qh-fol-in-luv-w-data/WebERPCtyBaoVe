"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { ActionItemControls } from "@/components/patterns/action-item-controls";
import { ACTION_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ActionItemRow } from "@/lib/data/action-items";
import { ACTION_SOURCE_LABEL, ACTION_STATUS_LABEL } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";

const columns: ColumnDef<ActionItemRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "title", header: "Việc", meta: { label: "Việc", wrap: true }, enableHiding: false, cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "assigneeName", header: "Người xử lý", meta: { label: "Người xử lý" } },
  { accessorKey: "dueDate", header: "Hạn", meta: { label: "Hạn" }, cell: ({ row }) => <span className="inline-flex items-center gap-2">{formatDate(row.original.dueDate)}{row.original.overdue && <StatusChip {...OVERDUE_META} />}</span> },
  { accessorKey: "sourceType", header: "Nguồn", meta: { label: "Nguồn" }, cell: ({ row: { original: r } }) => (r.sourceHref ? <Link className="text-accent-foreground hover:underline" href={r.sourceHref}>{r.sourceLabel}</Link> : r.sourceLabel) },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...ACTION_STATUS_META[row.original.status]} /> },
  { id: "thao-tac", header: "Thao tác", meta: { label: "Thao tác" }, enableSorting: false, cell: ({ row }) => <ActionItemControls item={row.original} /> },
];
const options = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));

export function ActionTable({ rows }: { rows: ActionItemRow[] }) {
  return <DataTable<ActionItemRow> tableId="viec-can-xu-ly" label="Danh sách việc cần xử lý" data={rows} columns={columns} getRowId={(r) => r.id}
    getSearchText={(r) => `${r.code} ${r.title} ${r.siteName} ${r.assigneeName}`} searchPlaceholder="Tìm việc, mục tiêu, người xử lý"
    facets={[{ columnId: "status", title: "Trạng thái", options: options(ACTION_STATUS_LABEL) }, { columnId: "sourceType", title: "Nguồn", options: options(ACTION_SOURCE_LABEL) }]} />;
}
