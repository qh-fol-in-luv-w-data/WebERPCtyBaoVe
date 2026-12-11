"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { FileOutput, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type FacetConfig } from "@/components/patterns/data-table";
import { DefinitionList } from "@/components/patterns/section-card";
import { EmptyState } from "@/components/patterns/empty-state";
import { StatusChip } from "@/components/patterns/status-chip";
import type { EmployeeRow } from "@/lib/data/employees";
import type { CertStatus } from "@/lib/domain/employee";
import { EMPLOYEE_STATUS_LABEL } from "@/lib/domain/employee";
import { formatDate } from "@/lib/domain/format";
import type { EmployeeStatus } from "@/lib/domain/types";
import { CERT_STATUS_META, EMPLOYEE_STATUS_TONE } from "./status-meta";

const columns: ColumnDef<EmployeeRow, unknown>[] = [
  { accessorKey: "code", header: "Mã NV", meta: { label: "Mã NV" }, cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
  {
    accessorKey: "fullName", header: "Họ tên", meta: { label: "Họ tên" }, enableHiding: false,
    cell: ({ row }) => <Link href={`/nhan-su/${row.original.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-accent-foreground hover:underline">{row.original.fullName}</Link>,
  },
  { accessorKey: "jobTitle", header: "Chức danh", meta: { label: "Chức danh" } },
  { accessorKey: "branchId", header: "Chi nhánh", meta: { label: "Chi nhánh" }, cell: ({ row }) => row.original.branchName },
  { accessorKey: "siteId", header: "Mục tiêu", meta: { label: "Mục tiêu" }, cell: ({ row }) => row.original.siteName ?? <span className="text-muted-foreground">Chưa điều động</span> },
  {
    accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" },
    cell: ({ row }) => { const t = EMPLOYEE_STATUS_TONE[row.original.status]; return <StatusChip size="sm" tone={t.tone} icon={t.icon} label={EMPLOYEE_STATUS_LABEL[row.original.status]} />; },
  },
  {
    accessorKey: "certStatus", header: "Chứng chỉ NVBV", meta: { label: "Chứng chỉ NVBV" },
    cell: ({ row }) => { const m = CERT_STATUS_META[row.original.certStatus]; return <StatusChip size="sm" tone={m.tone} icon={m.icon} label={m.label} />; },
  },
  { accessorKey: "tenure", header: "Thâm niên", meta: { label: "Thâm niên" }, enableSorting: false },
  { accessorKey: "phone", header: "Số điện thoại", meta: { label: "Số điện thoại" }, cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
];

export function EmployeeTable({ rows, canExport, canWrite }: { rows: EmployeeRow[]; canExport: boolean; canWrite: boolean }) {
  const router = useRouter();
  const uniq = <T,>(arr: T[]) => [...new Map(arr.map((x) => [JSON.stringify(x), x])).values()];
  const facets: FacetConfig[] = [
    { columnId: "branchId", title: "Chi nhánh", options: uniq(rows.map((r) => ({ value: r.branchId, label: r.branchName }))) },
    { columnId: "siteId", title: "Mục tiêu", options: uniq(rows.filter((r) => r.siteId).map((r) => ({ value: r.siteId!, label: r.siteName! }))) },
    { columnId: "status", title: "Trạng thái", options: (Object.keys(EMPLOYEE_STATUS_LABEL) as EmployeeStatus[]).map((s) => ({ value: s, label: EMPLOYEE_STATUS_LABEL[s] })) },
    { columnId: "certStatus", title: "Chứng chỉ NVBV", options: (Object.keys(CERT_STATUS_META) as CertStatus[]).map((s) => ({ value: s, label: CERT_STATUS_META[s].label })) },
  ];
  return (
    <DataTable<EmployeeRow>
      label="Danh sách hồ sơ nhân sự" tableId="nhan-su" data={rows} columns={columns} getRowId={(r) => r.id}
      getSearchText={(r) => `${r.fullName} ${r.code} ${r.phone}`} searchPlaceholder="Tìm theo tên, mã NV, số điện thoại" facets={facets}
      bulkActions={canExport ? (sel) => (
        <Button variant="outline" size="sm" className="h-7" onClick={() => router.push(`/nhan-su/ly-lich?ids=${sel.map((r) => r.id).join(",")}`)}>
          <FileOutput aria-hidden className="size-4" />Xuất lý lịch ({sel.length})
        </Button>
      ) : undefined}
      previewTitle={(r) => r.fullName}
      renderPreview={(r) => (
        <div className="space-y-4">
          <DefinitionList items={[
            { label: "Mã NV", value: r.code, mono: true }, { label: "Chức danh", value: r.jobTitle }, { label: "Chi nhánh", value: r.branchName },
            { label: "Mục tiêu đang trực", value: r.siteName }, { label: "Ngày vào làm", value: formatDate(r.hireDate) }, { label: "Thâm niên", value: r.tenure },
            { label: "Chứng chỉ NVBV", value: `${CERT_STATUS_META[r.certStatus].label}${r.certExpiry ? ` – hết hạn ${formatDate(r.certExpiry)}` : ""}` },
            { label: "Thiếu điều kiện", value: r.missing.length ? r.missing.join(", ") : "Không" },
          ]} />
          <Button asChild className="w-full"><Link href={`/nhan-su/${r.id}`}>Mở hồ sơ</Link></Button>
        </div>
      )}
      emptyState={<EmptyState icon={Users} title="Chưa có hồ sơ nào" description="Phạm vi đang chọn chưa có nhân viên." action={canWrite ? <Button asChild><Link href="/nhan-su/moi">Tạo hồ sơ</Link></Button> : undefined} />}
    />
  );
}
