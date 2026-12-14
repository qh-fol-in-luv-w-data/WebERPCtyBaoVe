"use client";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { reviewWeeklyReportAction } from "../actions";

export function ReviewActions({ id }: { id: string }) {
  return (
    <>
      <FormDialog title="Trả lại báo cáo" description="Chỉ huy sửa rồi nộp lại trên app." trigger={<Button variant="outline">Trả lại</Button>}>
        <SchemaForm schemaKey="weeklyReview" submitLabel="Trả lại" successMessage="Đã trả lại báo cáo" defaults={{ decision: "return", note: "" }} action={(v) => reviewWeeklyReportAction(id, v)}
          fields={[{ name: "note", label: "Chỗ cần sửa", type: "textarea", required: true }]} />
      </FormDialog>
      <FormDialog title="Duyệt báo cáo tuần" trigger={<Button>Duyệt</Button>}>
        <SchemaForm schemaKey="weeklyReview" submitLabel="Duyệt" successMessage="Đã duyệt báo cáo tuần" defaults={{ decision: "approve", note: "" }} action={(v) => reviewWeeklyReportAction(id, v)}
          fields={[{ name: "note", label: "Nhận xét", type: "textarea" }]} />
      </FormDialog>
    </>
  );
}
