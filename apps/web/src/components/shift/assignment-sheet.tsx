"use client";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FormHostContext } from "@/components/patterns/form-host";
import { SchemaForm } from "@/components/patterns/schema-form";
import type { ActionResult } from "@/lib/data/errors";
import { dayLabel } from "./shift-status";

/** Xếp một ca vào lịch nháp. Mở từ ô trống của lưới (người và ngày điền sẵn). */
export function AssignmentSheet({ open, onOpenChange, defaults, people, templates, action }: {
  open: boolean; onOpenChange: (open: boolean) => void; defaults: { employeeId: string; shiftDate: string };
  people: { id: string; name: string; code: string; member?: boolean }[]; templates: { id: string; code: string; name: string; startTime: string; endTime: string }[];
  action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[480px]">
        <SheetHeader><SheetTitle>Xếp ca</SheetTitle><SheetDescription>{defaults.shiftDate ? dayLabel(defaults.shiftDate) : ""}. Lỗi giờ nghỉ, trùng ca hiện ngay trên lịch sau khi lưu.</SheetDescription></SheetHeader>
        <div className="px-4 pb-6">
          <FormHostContext.Provider value={{ close: () => onOpenChange(false) }}>
            <SchemaForm key={`${defaults.employeeId}-${defaults.shiftDate}`} schemaKey="shiftAssignment" submitLabel="Xếp ca" successMessage="Đã xếp ca" action={action}
              defaults={{ employeeId: defaults.employeeId, shiftTemplateId: templates[0]?.id ?? "", shiftDate: defaults.shiftDate, note: "" }}
              fields={[
                { name: "employeeId", label: "Nhân viên", type: "select", required: true, span: 6, options: people.map((p) => ({ value: p.id, label: `${p.name} (${p.code})${p.member === false ? " · Mục tiêu khác" : ""}` })) },
                { name: "shiftTemplateId", label: "Ca", type: "select", required: true, options: templates.map((t) => ({ value: t.id, label: `${t.code} · ${t.startTime}–${t.endTime}` })) },
                { name: "shiftDate", label: "Ngày trực", type: "date", required: true },
                { name: "note", label: "Ghi chú", type: "textarea" },
              ]} />
          </FormHostContext.Provider>
        </div>
      </SheetContent>
    </Sheet>
  );
}
