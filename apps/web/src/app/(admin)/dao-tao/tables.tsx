"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { COURSE_STATUS_META, ENROLLMENT_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { CourseRow, LearnerRow, PathProgressRow } from "@/lib/data/training-admin";
import { formatDate } from "@/lib/domain/format";
import { CATEGORY_LABEL } from "./training-tabs";

const link = "font-medium text-accent-foreground hover:underline";
const courseColumns: ColumnDef<CourseRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "name", header: "Khóa học", meta: { label: "Khóa học" }, enableHiding: false, cell: ({ row: { original: c } }) => <Link className={link} href={`/dao-tao/khoa-hoc/${c.id}`}>{c.name}</Link> },
  { accessorKey: "category", header: "Nhóm", meta: { label: "Nhóm" }, cell: ({ row }) => CATEGORY_LABEL[row.original.category] },
  { accessorKey: "version", header: "Phiên bản", meta: { label: "Phiên bản", numeric: true } },
  { accessorKey: "lessons", header: "Số bài", meta: { label: "Số bài", numeric: true } },
  { accessorKey: "questions", header: "Số câu hỏi", meta: { label: "Số câu hỏi", numeric: true } },
  { accessorKey: "learners", header: "Lượt học", meta: { label: "Lượt học", numeric: true } },
  { accessorKey: "passed", header: "Đạt", meta: { label: "Đạt", numeric: true } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...COURSE_STATUS_META[row.original.status]} /> },
];
export function CourseTable({ rows }: { rows: CourseRow[] }) {
  return <DataTable<CourseRow> tableId="khoa-hoc" label="Danh sách khóa học" data={rows} columns={courseColumns} getRowId={(r) => r.id} getSearchText={(r) => `${r.code} ${r.name}`} searchPlaceholder="Tìm khóa học"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(COURSE_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}

const learnerColumns: ColumnDef<LearnerRow, unknown>[] = [
  { accessorKey: "employeeCode", header: "Mã NV", meta: { label: "Mã NV" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.employeeCode}</span> },
  { accessorKey: "employeeName", header: "Họ tên", meta: { label: "Họ tên" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className={link} href={`/nhan-su/${r.employeeId}?tab=dao-tao`}>{r.employeeName}</Link> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "courseName", header: "Khóa học", meta: { label: "Khóa học" } },
  { accessorKey: "courseVersion", header: "Phiên bản", meta: { label: "Phiên bản", numeric: true } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <span className="inline-flex gap-3"><StatusChip {...ENROLLMENT_STATUS_META[r.status]} />{r.overdue && <StatusChip {...OVERDUE_META} />}</span> },
  { accessorKey: "bestScore", header: "Điểm", meta: { label: "Điểm", numeric: true }, cell: ({ row }) => row.original.bestScore ?? "—" },
  { accessorKey: "attempts", header: "Lượt làm", meta: { label: "Lượt làm", numeric: true }, cell: ({ row: { original: r } }) => (r.source === "offline" ? "Học tại lớp" : r.attempts) },
  { accessorKey: "dueDate", header: "Hạn", meta: { label: "Hạn" }, cell: ({ row }) => (row.original.dueDate ? formatDate(row.original.dueDate) : "—") },
  { accessorKey: "completedAt", header: "Hoàn thành", meta: { label: "Hoàn thành" }, cell: ({ row }) => (row.original.completedAt ? formatDate(row.original.completedAt) : "—") },
];
export function LearnerTable({ rows, courses }: { rows: LearnerRow[]; courses?: string[] }) {
  const facets = [{ columnId: "status", title: "Trạng thái", options: Object.entries(ENROLLMENT_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }];
  return <DataTable<LearnerRow> tableId={courses ? "hoc-vien" : "hoc-vien-khoa"} label="Danh sách học viên" data={rows} columns={courses ? learnerColumns : learnerColumns.filter((c) => !("accessorKey" in c) || c.accessorKey !== "courseName")}
    getRowId={(r) => r.id} getSearchText={(r) => `${r.employeeCode} ${r.employeeName} ${r.courseName} ${r.siteName}`} searchPlaceholder="Tìm học viên"
    facets={courses ? [{ columnId: "courseName", title: "Khóa học", options: courses.map((c) => ({ value: c, label: c })) }, ...facets] : facets} />;
}

const progressColumns: ColumnDef<PathProgressRow, unknown>[] = [
  { accessorKey: "employeeCode", header: "Mã NV", meta: { label: "Mã NV" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.employeeCode}</span> },
  { accessorKey: "employeeName", header: "Họ tên", meta: { label: "Họ tên" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className={link} href={`/nhan-su/${r.employeeId}?tab=dao-tao`}>{r.employeeName}</Link> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "passed", header: "Khóa đã đạt", meta: { label: "Khóa đã đạt", numeric: true }, cell: ({ row: { original: r } }) => `${r.passed}/${r.total}` },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <span className="inline-flex gap-3"><StatusChip {...ENROLLMENT_STATUS_META[r.status]} />{r.overdue && <StatusChip {...OVERDUE_META} />}</span> },
  { accessorKey: "dueDate", header: "Hạn gần nhất", meta: { label: "Hạn gần nhất" }, cell: ({ row }) => (row.original.dueDate ? formatDate(row.original.dueDate) : "—") },
];
export function PathProgressTable({ rows }: { rows: PathProgressRow[] }) {
  return <DataTable<PathProgressRow> tableId="tien-do-lo-trinh" label="Tiến độ học viên" data={rows} columns={progressColumns} getRowId={(r) => r.employeeId} getSearchText={(r) => `${r.employeeCode} ${r.employeeName} ${r.siteName}`} searchPlaceholder="Tìm học viên"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(ENROLLMENT_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
