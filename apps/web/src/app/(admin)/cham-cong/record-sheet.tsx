"use client";
import Link from "next/link";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { EXCEPTION_LABEL, type AttendanceRow } from "@/lib/data/attendance";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { editTimesAction } from "./actions";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL, MINUTE_GROUPS } from "./attendance-status";

/** Xem nhanh một bản chấm công (mở từ bảng) và sửa giờ khi còn ở bước chờ duyệt công */
export function RecordSheet({ row, canEdit }: { row: AttendanceRow; canEdit: boolean }) {
  const editable = canEdit && !row.locked && (row.status === "open" || row.status === "pending");
  const ci = row.checkInAt, co = row.checkOutAt;
  return (
    <div className="space-y-5">
      <StatusChip {...ATTENDANCE_STATUS_META[row.status]} size="lg" />
      {row.locked && <p className="text-sm text-muted-foreground">Ngày này thuộc kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.</p>}
      <DefinitionList items={[
        { label: "Nhân viên", value: <Link className="text-accent-foreground hover:underline" href={`/cham-cong/bang-cong/${row.employeeId}?ky=${row.workDate.slice(0, 7)}`}>{row.employeeName} ({row.employeeCode})</Link> },
        { label: "Mục tiêu", value: row.siteName },
        { label: "Ngày công", value: formatDate(row.workDate) },
        { label: "Ca", value: row.shiftLabel ?? "Không gắn ca" },
        { label: "Giờ vào", value: formatDateTime(ci) },
        { label: "Giờ ra", value: co ? formatDateTime(co) : "Chưa ra ca" },
        { label: "Cách chấm", value: `${METHOD_LABEL[row.method]}${row.methodNote ? ` · ${row.methodNote}` : ""}` },
        { label: "Người ghi", value: row.recordedByName },
        ...MINUTE_GROUPS.map((g) => ({ label: `Giờ ${g.label.toLowerCase()}`, value: hoursLabel(row.minutes[g.key]) })),
        ...(row.exceptions.length ? [{ label: "Ngoại lệ", value: row.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ") }] : []),
        ...(row.returnNote ? [{ label: "Ghi chú trả lại", value: row.returnNote }] : []),
        ...(row.rejectReason ? [{ label: "Lý do từ chối", value: row.rejectReason }] : []),
        ...(row.timeApprovedByName ? [{ label: "Duyệt công", value: row.timeApprovedByName }] : []),
        ...(row.payApprovedByName ? [{ label: "Duyệt lương", value: row.payApprovedByName }] : []),
      ]} />
      {editable && (
        <FormDialog title="Sửa giờ vào ra" description="Phút công tính lại theo giờ mới. Nhật ký giữ giờ cũ." trigger={<Button variant="outline">Sửa giờ</Button>}>
          <SchemaForm schemaKey="attendanceEdit" submitLabel="Lưu giờ mới" successMessage="Đã sửa giờ" action={(v) => editTimesAction(row.id, v)}
            defaults={{ checkInDate: ci.slice(0, 10), checkInTime: ci.slice(11, 16), checkOutDate: (co ?? ci).slice(0, 10), checkOutTime: co ? co.slice(11, 16) : "", reason: "" }}
            fields={[
              { name: "checkInDate", label: "Ngày vào", type: "date", required: true }, { name: "checkInTime", label: "Giờ vào", type: "text", required: true, inputMode: "numeric" },
              { name: "checkOutDate", label: "Ngày ra", type: "date", required: true }, { name: "checkOutTime", label: "Giờ ra", type: "text", required: true, inputMode: "numeric" },
              { name: "reason", label: "Lý do sửa", type: "textarea", required: true },
            ]} />
        </FormDialog>
      )}
    </div>
  );
}
