"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { WeeklyRow } from "@/lib/data/weekly-reports";
import { formatDateTime } from "@/lib/domain/format";

const columns: ColumnDef<WeeklyRow, unknown>[] = [
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row: { original: r } }) => (r.reportId ? <Link className="font-medium text-accent-foreground hover:underline" href={`/bao-cao-tuan/${r.reportId}`}>{r.siteName}</Link> : <span className="font-medium">{r.siteName}</span>) },
  { accessorKey: "commanderName", header: "Chỉ huy", meta: { label: "Chỉ huy" } },
  { accessorKey: "state", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...WEEKLY_STATE_META[r.state]} detail={r.lateDays > 0 ? `nộp trễ ${r.lateDays} ngày` : undefined} /> },
  { accessorKey: "submittedAt", header: "Nộp lúc", meta: { label: "Nộp lúc" }, cell: ({ row: { original: r } }) => (r.submittedAt ? formatDateTime(r.submittedAt) : "—") },
  { accessorKey: "backlog", header: "Việc tồn đọng", meta: { label: "Việc tồn đọng", numeric: true } },
  { accessorKey: "remindedAt", header: "Đã nhắc lúc", meta: { label: "Đã nhắc lúc" }, cell: ({ row: { original: r } }) => (r.remindedAt ? formatDateTime(r.remindedAt) : "—") },
];

export function WeeklyTable({ rows }: { rows: WeeklyRow[] }) {
  return <DataTable<WeeklyRow> tableId="bao-cao-tuan" label="Báo cáo tuần theo mục tiêu" data={rows} columns={columns} getRowId={(r) => r.siteId} getSearchText={(r) => `${r.siteName} ${r.commanderName}`} searchPlaceholder="Tìm mục tiêu, chỉ huy"
    facets={[{ columnId: "state", title: "Trạng thái", options: Object.entries(WEEKLY_STATE_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
