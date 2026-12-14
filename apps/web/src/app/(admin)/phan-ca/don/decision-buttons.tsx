"use client";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { decideLeaveAction, decideSwapAction } from "../actions";

/** Duyệt / Từ chối một đơn nghỉ hoặc nhường ca. Từ chối phải ghi lý do. */
export function DecisionButtons({ kind, id, who }: { kind: "leave" | "swap"; id: string; who: string }) {
  const action = kind === "leave" ? decideLeaveAction : decideSwapAction;
  const what = kind === "leave" ? "đơn nghỉ" : "nhường ca";
  return (
    <div className="flex justify-end gap-2">
      <FormDialog title={`Từ chối ${what} của ${who}`} trigger={<Button size="sm" variant="outline" aria-label={`Từ chối ${what} của ${who}`}>Từ chối</Button>}>
        <SchemaForm schemaKey="decision" submitLabel="Từ chối" successMessage={`Đã từ chối ${what}`} defaults={{ decision: "reject", note: "" }} action={(v) => action(id, v)}
          fields={[{ name: "note", label: "Lý do từ chối", type: "textarea", required: true }]} />
      </FormDialog>
      <FormDialog title={`Duyệt ${what} của ${who}`} description={kind === "leave" ? "Mọi ca đã công bố trong những ngày nghỉ sẽ thành ca vắng, chờ chọn người thay." : "Ca chuyển sang người nhận sau khi kiểm giờ nghỉ và trùng ca."}
        trigger={<Button size="sm" variant="outline" aria-label={`Duyệt ${what} của ${who}`}>Duyệt</Button>}>
        <SchemaForm schemaKey="decision" submitLabel="Duyệt" successMessage={`Đã duyệt ${what}`} defaults={{ decision: "approve", note: "" }} action={(v) => action(id, v)}
          fields={[{ name: "note", label: "Ghi chú", type: "textarea" }]} />
      </FormDialog>
    </div>
  );
}
