"use client";
import { ClipboardPen } from "lucide-react";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { recordManualAction } from "./actions";

export interface ManualOptions {
  employees: { value: string; label: string }[]; sites: { value: string; label: string }[]; shifts: { value: string; label: string }[]; today: string;
}

/** Chấm hộ (luật C7): chỉ huy ghi giờ vào/ra thay bảo vệ, bắt buộc lý do */
export function ManualDialog({ options }: { options: ManualOptions }) {
  return (
    <FormDialog title="Chấm hộ" description="Dùng khi bảo vệ không chấm được trên app. Bản chấm hộ ghi tên người chấm và lý do." size="sheet"
      trigger={<Button><ClipboardPen aria-hidden className="size-4" />Chấm hộ</Button>}>
      <SchemaForm schemaKey="attendanceManual" submitLabel="Lưu bản chấm công" successMessage="Đã chấm hộ" action={recordManualAction}
        defaults={{ employeeId: "", siteId: options.sites[0]?.value ?? "", shiftAssignmentId: "", checkInDate: options.today, checkInTime: "", checkOutDate: options.today, checkOutTime: "", reason: "" }}
        fields={[
          { name: "employeeId", label: "Nhân viên", type: "select", required: true, span: 6, options: [{ value: "", label: "Chọn nhân viên" }, ...options.employees] },
          { name: "siteId", label: "Mục tiêu", type: "select", required: true, span: 6, options: options.sites },
          { name: "shiftAssignmentId", label: "Ca", type: "select", span: 6, hint: "Bỏ trống nếu làm ngoài lịch.", options: [{ value: "", label: "Không gắn ca" }, ...options.shifts] },
          { name: "checkInDate", label: "Ngày vào", type: "date", required: true },
          { name: "checkInTime", label: "Giờ vào", type: "text", required: true, hint: "Dạng 18:05", inputMode: "numeric" },
          { name: "checkOutDate", label: "Ngày ra", type: "date", required: true },
          { name: "checkOutTime", label: "Giờ ra", type: "text", required: true, hint: "Dạng 06:10", inputMode: "numeric" },
          { name: "reason", label: "Lý do chấm hộ", type: "textarea", required: true },
        ]} />
    </FormDialog>
  );
}
