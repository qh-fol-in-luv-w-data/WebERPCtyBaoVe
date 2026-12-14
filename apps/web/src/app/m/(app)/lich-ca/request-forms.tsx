"use client";
import { useRouter } from "next/navigation";
import { FormHostContext } from "@/components/patterns/form-host";
import { SchemaForm } from "@/components/patterns/schema-form";
import { LEAVE_TYPE_LABEL } from "@/lib/domain/dot3-schemas";
import { requestLeaveAction, requestSwapAction } from "./actions";

/** Form một cột trên app; lưu xong hoặc Hủy thì về Lịch ca */
function BackToShifts({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <FormHostContext.Provider value={{ close: () => router.push("/m/lich-ca") }}>
      {/* Vùng chạm ≥ 48px cho select, DateInput và nút của SchemaForm trên app (spec 6.1) */}
      <div className="[&_select]:h-12 [&_select]:text-base [&_[data-slot=input]]:h-12 [&_[data-slot=input]]:pr-12 [&_[data-slot=input]]:text-base [&_button]:h-12 [&_button]:text-base [&_button[aria-label='Chọn ngày']]:w-12">
        {children}
      </div>
    </FormHostContext.Provider>
  );
}

export function LeaveForm({ today }: { today: string }) {
  return (
    <BackToShifts>
      <SchemaForm schemaKey="leaveRequest" submitLabel="Gửi đơn" successMessage="Đã gửi đơn nghỉ. Chờ chỉ huy duyệt." action={requestLeaveAction}
        defaults={{ leaveType: "annual", startDate: today, endDate: today, reason: "" }}
        fields={[
          { name: "leaveType", label: "Loại nghỉ", type: "select", required: true, span: 6, options: Object.entries(LEAVE_TYPE_LABEL).map(([value, label]) => ({ value, label })) },
          { name: "startDate", label: "Từ ngày", type: "date", required: true, span: 6 },
          { name: "endDate", label: "Đến ngày", type: "date", required: true, span: 6, hint: "Nghỉ một ngày thì chọn trùng ngày bắt đầu." },
          { name: "reason", label: "Lý do", type: "textarea", required: true },
        ]} />
    </BackToShifts>
  );
}

export function SwapForm({ assignmentId, colleagues }: { assignmentId: string; colleagues: { value: string; label: string }[] }) {
  return (
    <BackToShifts>
      <SchemaForm schemaKey="swapRequest" submitLabel="Gửi đơn nhường ca" successMessage="Đã gửi. Chờ người nhận đồng ý và chỉ huy duyệt." action={requestSwapAction}
        defaults={{ fromAssignmentId: assignmentId, toEmployeeId: "", reason: "" }}
        fields={[
          { name: "toEmployeeId", label: "Nhường cho", type: "select", required: true, span: 6, options: [{ value: "", label: "Chọn đồng nghiệp" }, ...colleagues] },
          { name: "reason", label: "Lý do", type: "textarea", required: true },
        ]} />
    </BackToShifts>
  );
}
