"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { INVITATION_STATE_META, PASS_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { InvitationRow } from "@/lib/data/surveys";
import { formatDateTime } from "@/lib/domain/format";
import { InvitationActions } from "./invitation-actions";

const base: ColumnDef<InvitationRow, unknown>[] = [
  { accessorKey: "projectName", header: "Dự án", meta: { label: "Dự án" }, enableHiding: false, cell: ({ row: { original: r } }) => (r.responseId ? <Link className="font-medium text-accent-foreground hover:underline" href={`/khao-sat/phan-hoi/${r.responseId}`}>{r.projectName}</Link> : <span className="font-medium">{r.projectName}</span>) },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" } },
  { accessorKey: "contactName", header: "Người nhận", meta: { label: "Người nhận" } },
  { accessorKey: "periodLabel", header: "Kỳ", meta: { label: "Kỳ" } },
  { accessorKey: "sentAt", header: "Gửi lúc", meta: { label: "Gửi lúc" }, cell: ({ row }) => formatDateTime(row.original.sentAt) },
  { accessorKey: "state", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...INVITATION_STATE_META[row.original.state]} /> },
];
const result: ColumnDef<InvitationRow, unknown>[] = [
  { id: "pass", accessorFn: (r) => (r.pass === null ? "" : r.pass ? "pass" : "fail"), header: "Kết quả", meta: { label: "Kết quả" }, cell: ({ row: { original: r } }) => (r.pass === null ? "—" : <StatusChip {...PASS_META[r.pass ? "pass" : "fail"]} detail={r.failed > 0 ? `${r.failed} câu` : undefined} />) },
  { accessorKey: "openItems", header: "Việc đang mở", meta: { label: "Việc đang mở", numeric: true } },
];
const manage: ColumnDef<InvitationRow, unknown>[] = [
  { accessorKey: "expiresAt", header: "Hạn trả lời", meta: { label: "Hạn trả lời" }, cell: ({ row }) => formatDateTime(row.original.expiresAt) },
  { id: "thao-tac", header: () => <span className="sr-only">Thao tác</span>, enableSorting: false, enableHiding: false, cell: ({ row }) => <InvitationActions row={row.original} /> },
];

export function InvitationTable({ rows, mode }: { rows: InvitationRow[]; mode: "summary" | "manage" | "read" }) {
  const columns = [...base, ...(mode === "summary" ? result : []), ...(mode === "manage" ? manage : [])];
  return <DataTable<InvitationRow> tableId={`khao-sat-${mode}`} label="Danh sách khảo sát" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.projectName} ${r.customerName} ${r.contactName}`} searchPlaceholder="Tìm dự án, khách hàng"
    facets={[{ columnId: "state", title: "Trạng thái", options: Object.entries(INVITATION_STATE_META).map(([value, m]) => ({ value, label: m.label })) }, ...(mode === "summary" ? [{ columnId: "pass", title: "Kết quả", options: Object.entries(PASS_META).map(([value, m]) => ({ value, label: m.label })) }] : [])]} />;
}
