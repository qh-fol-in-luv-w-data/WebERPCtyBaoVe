"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import {
  acknowledgeReminderAction, approveDocumentAction, approveTemplateAction, editTemplateAction, saveServiceContractAction, saveTemplateAction,
  setServiceContractStatusAction, updateServiceContractAction,
} from "./actions";

type Opt = { value: string; label: string };

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, ok: string, after?: () => void) => start(async () => {
    const res = await fn();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(ok);
    if (after) after(); else router.refresh();
  });
  return { pending, run, router };
}

export interface ServiceContractDefaults {
  contractNo: string; title: string; customerId: string; projectIds?: string[]; signedDate: string; effectiveFrom: string; effectiveTo: string; valueVnd: string; autoRenew: "co" | "khong"; noticeDays: string;
}

/** Thêm hoặc sửa HĐ dịch vụ. Khi đang hiệu lực chỉ sửa tên, báo trước và tự gia hạn (Ruling 3-2) */
export function ServiceContractDialog({ customers, defaults, id, activeOnly }: { customers: Opt[]; defaults?: ServiceContractDefaults; id?: string; activeOnly?: boolean }) {
  const router = useRouter();
  const action = async (values: Record<string, unknown>) => {
    const res = id ? await updateServiceContractAction(id, values) : await saveServiceContractAction(values);
    if (res.ok && !id) router.push(`/hop-dong/dich-vu/${res.data.id}`);
    return res;
  };
  return (
    <FormDialog title={id ? "Sửa hợp đồng dịch vụ" : "Thêm hợp đồng dịch vụ"}
      description={activeOnly ? "Hợp đồng đang hiệu lực không sửa trực tiếp số hợp đồng, khách hàng, thời hạn hay giá trị. Lập phụ lục để thay đổi." : "Hợp đồng mới ở trạng thái Nháp. Đưa vào hiệu lực sau khi có văn bản chính đã duyệt."} size="sheet"
      trigger={id ? <Button variant="outline"><Pencil aria-hidden className="size-4" />Sửa</Button> : <Button><Plus aria-hidden className="size-4" />Thêm HĐ dịch vụ</Button>}>
      <SchemaForm schemaKey="serviceContract" submitLabel={id ? "Lưu thay đổi" : "Thêm hợp đồng"} successMessage={id ? "Đã lưu hợp đồng" : "Đã thêm hợp đồng nháp"} action={action}
        defaults={{ projectIds: defaults?.projectIds ?? [], ...(defaults ?? { contractNo: "", title: "", customerId: customers[0]?.value ?? "", signedDate: "", effectiveFrom: "", effectiveTo: "", valueVnd: "", autoRenew: "khong", noticeDays: "30" }) }}
        fields={activeOnly ? [
          { name: "title", label: "Tên hợp đồng", type: "text", required: true, span: 6 },
          { name: "noticeDays", label: "Báo trước (ngày)", type: "number", required: true, inputMode: "numeric", hint: "Nhắc hạn trước ngày hết hạn chừng này ngày." },
          { name: "autoRenew", label: "Tự gia hạn", type: "select", required: true, options: [{ value: "khong", label: "Không" }, { value: "co", label: "Có" }] },
        ] : [
          { name: "contractNo", label: "Số hợp đồng", type: "text", required: true, hint: "Ví dụ 06/2026/HĐDV" },
          { name: "customerId", label: "Khách hàng", type: "select", required: true, options: customers },
          { name: "title", label: "Tên hợp đồng", type: "text", required: true, span: 6 },
          { name: "signedDate", label: "Ngày ký", type: "date" },
          { name: "valueVnd", label: "Giá trị (đồng)", type: "number", inputMode: "numeric" },
          { name: "effectiveFrom", label: "Hiệu lực từ", type: "date", required: true },
          { name: "effectiveTo", label: "Hết hạn", type: "date", hint: "Bỏ trống nếu không thời hạn." },
          { name: "noticeDays", label: "Báo trước (ngày)", type: "number", required: true, inputMode: "numeric", hint: "Nhắc hạn trước ngày hết hạn chừng này ngày." },
          { name: "autoRenew", label: "Tự gia hạn", type: "select", required: true, options: [{ value: "khong", label: "Không" }, { value: "co", label: "Có" }] },
        ]} />
    </FormDialog>
  );
}

export function ContractStatusButtons({ id, contractNo, activate, terminate }: { id: string; contractNo: string; activate: boolean; terminate: boolean }) {
  const { pending, run } = useRun();
  return (
    <>
      {activate && <ConfirmDialog title={`Đưa HĐ ${contractNo} vào hiệu lực?`} description="Hợp đồng sẽ hiện ở tab HĐ dịch vụ với trạng thái Hiệu lực và được nhắc hạn." confirmLabel="Đưa vào hiệu lực"
        trigger={<Button disabled={pending}>Đưa vào hiệu lực</Button>} onConfirm={() => run(() => setServiceContractStatusAction(id, "active"), "Hợp đồng đã có hiệu lực")} />}
      {terminate && <ConfirmDialog title={`Chấm dứt HĐ ${contractNo}?`} description="Không hoàn tác được trong bản demo. Hợp đồng không còn được nhắc hạn." confirmLabel="Chấm dứt" destructive
        trigger={<Button variant="outline" disabled={pending}>Chấm dứt</Button>} onConfirm={() => run(() => setServiceContractStatusAction(id, "terminated"), "Đã chấm dứt hợp đồng")} />}
    </>
  );
}

export function ApproveDocumentButton({ id, title }: { id: string; title: string }) {
  const { pending, run } = useRun();
  return (
    <ConfirmDialog title={`Duyệt "${title}"?`} description="Sau khi duyệt, văn bản in được và không sửa được nữa." confirmLabel="Duyệt"
      trigger={<Button disabled={pending}><Check aria-hidden className="size-4" />Duyệt văn bản</Button>} onConfirm={() => run(() => approveDocumentAction(id), "Đã duyệt văn bản")} />
  );
}

export function PrintButton({ label = "In văn bản" }: { label?: string }) {
  return <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden className="size-4" />{label}</Button>;
}

const TEMPLATE_FIELDS_HINT = "Chỗ điền viết {{ten_khoa}}: chữ thường không dấu, số, gạch dưới. Tiêu đề dùng #, danh sách dùng -, in đậm **chữ**.";

export function TemplateDialog({ edit }: { edit?: { id: string; code: string; contractType: "service" | "labor"; name: string; body: string; status: "draft" | "legal_approved" | "retired" } }) {
  const router = useRouter();
  const action = async (values: Record<string, unknown>) => {
    const res = edit ? await editTemplateAction(edit.id, values) : await saveTemplateAction(values);
    if (res.ok && res.data.created) router.push(`/hop-dong/mau/${res.data.id}`);
    return res;
  };
  const newVersion = edit && edit.status !== "draft";
  return (
    <FormDialog title={edit ? (newVersion ? `Sửa mẫu ${edit.code} (tạo phiên bản mới)` : `Sửa bản nháp ${edit.code}`) : "Thêm mẫu hợp đồng"} size="sheet"
      description={newVersion ? "Mẫu đã duyệt giữ nguyên. Thay đổi lưu thành phiên bản mới ở trạng thái Nháp, chờ quản trị duyệt." : TEMPLATE_FIELDS_HINT}
      trigger={edit ? <Button variant="outline"><Pencil aria-hidden className="size-4" />{newVersion ? "Sửa thành bản mới" : "Sửa bản nháp"}</Button> : <Button><Plus aria-hidden className="size-4" />Thêm mẫu</Button>}>
      <SchemaForm schemaKey="template" submitLabel={newVersion ? "Lưu phiên bản mới" : "Lưu bản nháp"} successMessage="Đã lưu mẫu" action={action}
        defaults={edit ? { code: edit.code, contractType: edit.contractType, name: edit.name, body: edit.body } : { code: "", contractType: "service", name: "", body: "" }}
        fields={[
          ...(edit ? [] : [
            { name: "code", label: "Mã mẫu", type: "text" as const, required: true, hint: "Ví dụ TPL-PLDV" },
            { name: "contractType", label: "Loại hợp đồng", type: "select" as const, required: true, options: [{ value: "service", label: "HĐ dịch vụ" }, { value: "labor", label: "HĐ lao động" }] },
          ]),
          { name: "name", label: "Tên mẫu", type: "text", required: true, span: 6 },
          { name: "body", label: "Nội dung (Markdown)", type: "textarea", required: true, hint: TEMPLATE_FIELDS_HINT },
        ]} />
    </FormDialog>
  );
}

export function ApproveTemplateButton({ id, code, version }: { id: string; code: string; version: number }) {
  const { pending, run } = useRun();
  return (
    <ConfirmDialog title={`Duyệt mẫu ${code} v${version}?`} description="Thay pháp chế trong bản demo. Phiên bản đang dùng của mẫu này chuyển sang Ngừng dùng; văn bản đã soạn giữ nguyên." confirmLabel="Duyệt mẫu"
      trigger={<Button disabled={pending}><Check aria-hidden className="size-4" />Duyệt mẫu</Button>} onConfirm={() => run(() => approveTemplateAction(id), `Đã duyệt mẫu ${code} v${version}`)} />
  );
}

export function AcknowledgeButton({ id }: { id: string }) {
  const { pending, run } = useRun();
  return <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => acknowledgeReminderAction(id), "Đã tắt nhắc hạn")}>Đã xử lý</Button>;
}
