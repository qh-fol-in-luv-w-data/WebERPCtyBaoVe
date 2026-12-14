"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, RenderFields, type FieldSpec } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { TRIGGER_LABEL } from "@/lib/domain/survey";
import { surveyScheduleSchema } from "@/lib/domain/survey-schema";
import { createScheduleAction, setScheduleActiveAction } from "../actions";

type Options = Record<"templates" | "customers" | "projects", { value: string; label: string }[]>;

function ScheduleForm({ options }: { options: Options }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({
    resolver: zodResolver(surveyScheduleSchema as never) as unknown as Resolver<FieldValues>,
    defaultValues: { name: "", templateId: options.templates.length === 1 ? options.templates[0]!.value : "", triggerType: "periodic", dayOfMonth: "1", scope: "all", customerId: "", projectId: "", responseDays: "14" },
  });
  const [trigger, scope] = useWatch({ control: form.control, name: ["triggerType", "scope"] }) as [string, string];
  const fields: FieldSpec[] = [
    { name: "name", label: "Tên lịch gửi", type: "text", required: true, span: 6 }, { name: "templateId", label: "Mẫu khảo sát", type: "select", required: true, options: options.templates, span: 6 },
    { name: "triggerType", label: "Thời điểm gửi", type: "select", required: true, options: Object.entries(TRIGGER_LABEL).map(([value, label]) => ({ value, label })) },
    ...(trigger === "periodic" ? [{ name: "dayOfMonth", label: "Ngày gửi trong tháng", type: "number", required: true, hint: "Từ 1 đến 28" } satisfies FieldSpec] : []),
    { name: "scope", label: "Phạm vi", type: "select", required: true, options: [{ value: "all", label: "Mọi dự án" }, { value: "customer", label: "Một khách hàng" }, { value: "project", label: "Một dự án" }] },
    ...(scope === "customer" ? [{ name: "customerId", label: "Khách hàng", type: "select", required: true, options: options.customers } satisfies FieldSpec] : []),
    ...(scope === "project" ? [{ name: "projectId", label: "Dự án", type: "select", required: true, options: options.projects } satisfies FieldSpec] : []),
    { name: "responseDays", label: "Hạn trả lời (ngày)", type: "number", required: true, hint: "Từ 3 đến 30 ngày" },
  ];
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit(() => start(async () => {
      const v = form.getValues();
      // Trường đang ẩn không gửi giá trị cũ lên
      const res = await createScheduleAction({ ...v, dayOfMonth: trigger === "periodic" ? v.dayOfMonth : "", customerId: scope === "customer" ? v.customerId : "", projectId: scope === "project" ? v.projectId : "" });
      if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors, fields.map((f) => f.name)); else toast.error(res.error); return; }
      toast.success(res.data.sent > 0 ? `Đã tạo lịch và gửi ${res.data.sent} khảo sát` : "Đã tạo lịch gửi");
      close();
      router.refresh();
    }))}>
      <RenderFields fields={fields} form={form} />
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Lưu lịch gửi</Button></div>
    </form>
  );
}

export function ScheduleDialog({ options }: { options: Options }) {
  return <FormDialog title="Tạo lịch gửi" description="Nếu ngày gửi là hôm nay và đã qua 08:00, khảo sát gửi ngay." trigger={<Button>Tạo lịch gửi</Button>}><ScheduleForm options={options} /></FormDialog>;
}

export function ScheduleToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <input type="checkbox" className="size-5 accent-primary" aria-label={`Bật lịch ${name}`} checked={active} disabled={pending} onChange={() => start(async () => {
    const res = await setScheduleActiveAction(id, !active);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(active ? "Đã tắt lịch gửi" : "Đã bật lịch gửi");
    router.refresh();
  })} />;
}
