"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, blockOnDateErrors, DateErrorContext, RenderFields, useDateErrorGate, type FieldSpec } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { projectCreateSchema } from "@/lib/domain/customer-schema";
import { createProjectAction, endProjectAction } from "./actions";

const FIELDS: FieldSpec[] = [
  { name: "name", label: "Tên dự án", type: "text", required: true, span: 6 }, { name: "serviceType", label: "Loại dịch vụ", type: "text", required: true, hint: "Ví dụ: Tòa nhà, Siêu thị", span: 6 },
  { name: "startDate", label: "Ngày bắt đầu", type: "date", required: true }, { name: "endDate", label: "Ngày kết thúc dự kiến", type: "date", hint: "Bỏ trống nếu không thời hạn" },
];

function ProjectForm({ customerId, sites, today }: { customerId: string; sites: { value: string; label: string }[]; today: string }) {
  const router = useRouter();
  const { close } = useFormHost();
  const dates = useDateErrorGate();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({ resolver: zodResolver(projectCreateSchema as never) as unknown as Resolver<FieldValues>, defaultValues: { name: "", serviceType: "", startDate: today, endDate: "", siteIds: [] } });
  const error = form.formState.errors.siteIds?.message as string | undefined;
  const save = form.handleSubmit(() => start(async () => {
    const res = await createProjectAction(customerId, form.getValues());
    if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors); else toast.error(res.error); return; }
    toast.success(`Đã tạo dự án ${res.data.code}`);
    close();
    router.push(`/muc-tieu/du-an/${res.data.id}`);
  }));
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { if (blockOnDateErrors(form, dates.errors, ["startDate", "endDate"])) { e.preventDefault(); return; } void save(e); }}>
      <DateErrorContext.Provider value={dates.report}><RenderFields fields={FIELDS} form={form} /></DateErrorContext.Provider>
      <fieldset className="space-y-2" aria-describedby={error ? "siteIds-loi" : undefined}>
        <legend className="text-sm font-medium">Mục tiêu thuộc dự án</legend>
        {sites.map((s) => <label key={s.value} className="flex min-h-10 items-center gap-3 rounded-md border px-3 text-sm"><input type="checkbox" value={s.value} className="size-4 accent-primary" {...form.register("siteIds")} />{s.label}</label>)}
        {error && <p id="siteIds-loi" role="alert" className="text-[13px] text-destructive">{error}</p>}
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Tạo dự án</Button></div>
    </form>
  );
}

export function ProjectDialog(props: { customerId: string; sites: { value: string; label: string }[]; today: string }) {
  return <FormDialog size="sheet" title="Tạo dự án" trigger={<Button size="sm" variant="outline">Tạo dự án</Button>}>
    {props.sites.length === 0 ? <p className="text-sm">Mọi mục tiêu của khách hàng đang thuộc dự án khác. Thêm mục tiêu mới ở tab Mục tiêu trước.</p> : <ProjectForm {...props} />}
  </FormDialog>;
}

export function EndProjectButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return <ConfirmDialog destructive title="Kết thúc dự án?" description={`${name} kết thúc hôm nay. Lịch tuần tra của các mục tiêu dừng từ ngày mai. Không mở lại được.`} confirmLabel="Kết thúc dự án" trigger={<Button variant="outline">Kết thúc dự án</Button>}
    onConfirm={async () => { const res = await endProjectAction(id); if (res.ok) { toast.success("Đã kết thúc dự án"); router.refresh(); } else toast.error(res.error); }} />;
}
