"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import {
  addHolidayAction, removeHolidayAction, saveBranchAction, saveShiftTemplateAction, setBranchActiveAction, setShiftTemplateActiveAction, updateCompanyAction,
} from "../actions";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, ok: string) => start(async () => {
    const res = await fn();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(ok);
    router.refresh();
  });
  return { pending, run };
}

export function CompanyDialog({ defaults }: { defaults: { name: string; hotline: string; defaultGraceMinutes: number } }) {
  return (
    <FormDialog title="Sửa thông tin công ty" description="Tên và hotline hiện trên báo cáo gửi khách, phiếu lương và thư mời khảo sát."
      trigger={<Button variant="outline"><Pencil aria-hidden className="size-4" />Sửa</Button>}>
      <SchemaForm schemaKey="company" submitLabel="Lưu" successMessage="Đã lưu thông tin công ty" action={(v) => updateCompanyAction(v)}
        defaults={{ ...defaults, defaultGraceMinutes: String(defaults.defaultGraceMinutes) }}
        fields={[
          { name: "name", label: "Tên công ty", type: "text", required: true, span: 6 },
          { name: "hotline", label: "Hotline", type: "tel", required: true, inputMode: "tel" },
          { name: "defaultGraceMinutes", label: "Ân hạn tuần tra mặc định (phút)", type: "number", required: true, inputMode: "numeric", hint: "Điền sẵn khi thêm lịch tuần tra mới. Lịch đã có giữ nguyên." },
        ]} />
    </FormDialog>
  );
}

export function BranchDialog({ branch }: { branch: { id: string; code: string; name: string; address: string; phone: string } }) {
  return (
    <FormDialog title={`Sửa chi nhánh ${branch.code}`} trigger={<Button size="sm" variant="ghost" aria-label={`Sửa chi nhánh ${branch.name}`}><Pencil aria-hidden className="size-4" />Sửa</Button>}>
      <SchemaForm schemaKey="branch" submitLabel="Lưu" successMessage="Đã lưu chi nhánh" action={(v) => saveBranchAction(branch.id, v)}
        defaults={{ name: branch.name, address: branch.address, phone: branch.phone }}
        fields={[
          { name: "name", label: "Tên chi nhánh", type: "text", required: true, span: 6 },
          { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 },
          { name: "phone", label: "Điện thoại", type: "tel", required: true, inputMode: "tel" },
        ]} />
    </FormDialog>
  );
}

export function BranchActiveButton({ id, name, active }: { id: string; name: string; active: boolean }) {
  const { pending, run } = useRun();
  if (active) return (
    <ConfirmDialog title={`Tắt chi nhánh ${name}?`} description="Chi nhánh tắt không chọn được cho tài khoản và khách hàng mới. Dữ liệu cũ giữ nguyên." confirmLabel="Tắt chi nhánh"
      trigger={<Button size="sm" variant="ghost" disabled={pending}>Tắt</Button>} onConfirm={() => run(() => setBranchActiveAction(id, false), `Đã tắt ${name}`)} />
  );
  return <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setBranchActiveAction(id, true), `Đã bật ${name}`)}>Bật lại</Button>;
}

export function ShiftTemplateDialog({ edit }: { edit?: { id: string; code: string; name: string; startTime: string; endTime: string; breakMinutes: number; used: boolean } }) {
  return (
    <FormDialog title={edit ? `Sửa ca mẫu ${edit.code}` : "Thêm ca mẫu"}
      description={edit?.used ? "Ca mẫu đã dùng trong lịch hoặc định mức: chỉ đổi được tên. Muốn đổi giờ thì ngừng dùng ca này và tạo ca mẫu mới." : "Giờ kết thúc nhỏ hơn giờ bắt đầu là ca qua đêm."}
      trigger={edit ? <Button size="sm" variant="ghost" aria-label={`Sửa ca mẫu ${edit.code}`}><Pencil aria-hidden className="size-4" />Sửa</Button> : <Button variant="outline"><Plus aria-hidden className="size-4" />Thêm ca mẫu</Button>}>
      <SchemaForm schemaKey="shiftTemplate" submitLabel={edit ? "Lưu" : "Thêm ca mẫu"} successMessage={edit ? "Đã lưu ca mẫu" : "Đã thêm ca mẫu"}
        action={(v) => saveShiftTemplateAction(v, edit?.id)}
        defaults={edit ? { code: edit.code, name: edit.name, startTime: edit.startTime, endTime: edit.endTime, breakMinutes: String(edit.breakMinutes) } : { code: "", name: "", startTime: "", endTime: "", breakMinutes: "0" }}
        fields={[
          ...(edit ? [] : [{ name: "code", label: "Mã ca", type: "text" as const, required: true, hint: "Ví dụ CA-N12" }]),
          { name: "name", label: "Tên ca", type: "text", required: true, span: edit ? 6 : 3 },
          { name: "startTime", label: "Giờ bắt đầu", type: "text", required: true, inputMode: "numeric", hint: "HH:mm", span: 2 },
          { name: "endTime", label: "Giờ kết thúc", type: "text", required: true, inputMode: "numeric", hint: "HH:mm", span: 2 },
          { name: "breakMinutes", label: "Nghỉ giữa ca (phút)", type: "number", required: true, inputMode: "numeric", span: 2 },
        ]} />
    </FormDialog>
  );
}

export function ShiftTemplateActiveButton({ id, code, active }: { id: string; code: string; active: boolean }) {
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setShiftTemplateActiveAction(id, !active), active ? `Đã ngừng dùng ${code}` : `Đã dùng lại ${code}`)}>
      {active ? "Ngừng dùng" : "Dùng lại"}
    </Button>
  );
}

export function HolidayDialog() {
  return (
    <FormDialog title="Thêm ngày lễ" description="Chỉ thêm ngày trong tương lai. Giờ làm ngày lễ được tính hệ số lễ."
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm ngày lễ</Button>}>
      <SchemaForm schemaKey="holiday" submitLabel="Thêm" successMessage="Đã thêm ngày lễ" action={(v) => addHolidayAction(v)} defaults={{ date: "", name: "" }}
        fields={[{ name: "date", label: "Ngày", type: "date", required: true }, { name: "name", label: "Tên ngày lễ", type: "text", required: true }]} />
    </FormDialog>
  );
}

export function RemoveHolidayButton({ date, label }: { date: string; label: string }) {
  const { pending, run } = useRun();
  return (
    <ConfirmDialog title={`Xóa ngày lễ ${label}?`} description="Ngày này sẽ tính công như ngày thường." confirmLabel="Xóa" destructive
      trigger={<Button size="sm" variant="ghost" disabled={pending} aria-label={`Xóa ngày lễ ${label}`}><Trash2 aria-hidden className="size-4" />Xóa</Button>}
      onConfirm={() => run(() => removeHolidayAction(date), "Đã xóa ngày lễ")} />
  );
}
