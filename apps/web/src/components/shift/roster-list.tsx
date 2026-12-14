"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { AssignmentView } from "@/lib/data/rosters";
import type { RosterIssue } from "@/lib/domain/shift";
import { ASSIGNMENT_STATUS_META, dayLabel, SOURCE_LABEL } from "./shift-status";

/** Lịch tuần dạng danh sách (spec 5.2): cùng dữ liệu với lưới, lọc và sắp xếp được; bấm tên để mở ca */
export function RosterList({ assignments, issues, onOpen }: { assignments: AssignmentView[]; issues: RosterIssue[]; onOpen: (a: AssignmentView) => void }) {
  const messages = (a: AssignmentView) => issues.filter((i) => i.severity === "error" && i.shiftIds.includes(a.id)).map((i) => i.message);
  const columns: ColumnDef<AssignmentView, unknown>[] = [
    { accessorKey: "employeeName", header: "Nhân viên", meta: { label: "Nhân viên" }, enableHiding: false, cell: ({ row: { original: a } }) => (
      <span><button type="button" onClick={() => onOpen(a)} aria-label={`Mở ca của ${a.employeeName}, ${dayLabel(a.shiftDate)} ${a.templateCode}`}
        className="rounded-sm font-medium text-accent-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{a.employeeName}</button><span className="block text-xs text-muted-foreground">{a.employeeCode}</span></span>) },
    { accessorKey: "shiftDate", header: "Ngày", meta: { label: "Ngày" }, cell: ({ row: { original: a } }) => dayLabel(a.shiftDate) },
    { accessorKey: "templateCode", header: "Ca", meta: { label: "Ca" } },
    { accessorKey: "timeLabel", header: "Giờ", meta: { label: "Giờ" }, cell: ({ row: { original: a } }) => <span className="tabular-nums">{a.timeLabel}</span> },
    { accessorKey: "source", header: "Nguồn", meta: { label: "Nguồn" }, cell: ({ row: { original: a } }) => SOURCE_LABEL[a.source] || "Xếp lịch" },
    { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: a } }) => <StatusChip {...ASSIGNMENT_STATUS_META[a.status]} detail={a.overdue ? "quá 24 giờ" : undefined} /> },
    { id: "loi", header: "Lỗi", meta: { label: "Lỗi", wrap: true }, cell: ({ row: { original: a } }) => { const m = messages(a); return m.length ? <span className="text-danger-fg">{m.join(" ")}</span> : "—"; } },
  ];
  const templates = [...new Set(assignments.map((a) => a.templateCode))].sort();
  return <DataTable<AssignmentView> tableId="lich-tuan" label="Lịch trực dạng danh sách" data={assignments} columns={columns} getRowId={(a) => a.id} getSearchText={(a) => `${a.employeeName} ${a.employeeCode} ${a.templateCode}`} searchPlaceholder="Tìm nhân viên, ca"
    facets={[
      { columnId: "templateCode", title: "Ca", options: templates.map((t) => ({ value: t, label: t })) },
      { columnId: "status", title: "Trạng thái", options: Object.entries(ASSIGNMENT_STATUS_META).map(([value, m]) => ({ value, label: m.label })) },
    ]} />;
}
