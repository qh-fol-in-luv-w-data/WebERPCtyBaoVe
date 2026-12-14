"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldRow } from "@/components/patterns/field";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, blockOnDateErrors, selectClass, useDateErrorGate } from "@/components/patterns/schema-form";
import { formatDate } from "@/lib/domain/format";
import { generateSlots } from "@/lib/domain/patrol";
import { patrolScheduleSchema } from "@/lib/domain/patrol-schema";
import { addPatrolScheduleAction } from "../actions";

const SCHEDULE_FIELD_ORDER = ["patrolPointId", "daysOfWeek", "windowStart", "windowEnd", "intervalMinutes", "graceMinutes", "minPhotos", "checklistTemplateId", "effectiveFrom", "effectiveTo"];
const DAYS = [{ v: "1", l: "T2" }, { v: "2", l: "T3" }, { v: "3", l: "T4" }, { v: "4", l: "T5" }, { v: "5", l: "T6" }, { v: "6", l: "T7" }, { v: "0", l: "CN" }];

export function ScheduleForm({ siteId, points, checklists, tomorrow, defaultGrace = 10 }: { siteId: string; points: { value: string; label: string }[]; checklists: { value: string; label: string }[]; tomorrow: string; defaultGrace?: number }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({
    resolver: zodResolver(patrolScheduleSchema as never) as unknown as Resolver<FieldValues>,
    defaultValues: { patrolPointId: "", daysOfWeek: [], windowStart: "", windowEnd: "", intervalMinutes: "60", graceMinutes: String(defaultGrace), minPhotos: "1", checklistTemplateId: "", effectiveFrom: tomorrow, effectiveTo: "" },
  });
  const v = useWatch({ control: form.control });
  const dates = useDateErrorGate();
  // Lỗi của ô ngày (sai ngày) hiện qua Field, ưu tiên hơn lỗi zod: một chỗ lỗi duy nhất
  const err = (k: string) => dates.errors[k] ?? (form.formState.errors[k]?.message as string | undefined);
  const aria = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-loi` : undefined });

  const preview = (() => {
    const parsed = patrolScheduleSchema.safeParse({ ...v, patrolPointId: v.patrolPointId || "x", checklistTemplateId: v.checklistTemplateId || "x", daysOfWeek: v.daysOfWeek?.length ? v.daysOfWeek : ["0", "1", "2", "3", "4", "5", "6"] });
    if (!parsed.success) return "Nhập cửa sổ giờ và chu kỳ để xem trước số ô.";
    const slots = generateSlots({ id: "xem-truoc", projectId: "", siteId, ...parsed.data, daysOfWeek: (v.daysOfWeek ?? []).map(Number) }, tomorrow);
    if (!v.daysOfWeek?.length || slots.length === 0) return `Ngày mai (${formatDate(tomorrow)}) không sinh ô nào.`;
    const overnight = parsed.data.windowEnd <= parsed.data.windowStart;
    return `Ngày mai (${formatDate(tomorrow)}) sinh ${slots.length} ô, từ ${parsed.data.windowStart} đến ${parsed.data.windowEnd}${overnight ? " hôm sau" : ""}.`;
  })();

  const onSubmit = form.handleSubmit(() => start(async () => {
    const res = await addPatrolScheduleAction(siteId, form.getValues());
    if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors, SCHEDULE_FIELD_ORDER); else toast.error(res.error); return; }
    toast.success("Đã thêm lịch tuần tra"); close(); router.refresh();
  }));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    if (blockOnDateErrors(form, dates.errors, SCHEDULE_FIELD_ORDER)) { e.preventDefault(); return; }
    void onSubmit(e);
  };

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-6 gap-4">
      <div className="col-span-6 sm:col-span-3"><Field label="Điểm tuần tra" htmlFor="patrolPointId" required error={err("patrolPointId")}>
        <select id="patrolPointId" className={selectClass} {...aria("patrolPointId")} {...form.register("patrolPointId")}><option value="">Chọn…</option>{points.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select>
      </Field></div>
      <fieldset className="col-span-6 space-y-2" aria-describedby={err("daysOfWeek") ? "daysOfWeek-loi" : undefined}>
        <legend className="text-sm font-medium">Ngày trong tuần<span className="sr-only"> (bắt buộc)</span></legend>
        <div className="flex flex-wrap items-center gap-2">
          {DAYS.map((d) => (
            <label key={d.v} className="flex items-center gap-1 rounded-md border px-2 py-1 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent">
              <input type="checkbox" value={d.v} {...form.register("daysOfWeek")} className="accent-[var(--primary)]" />{d.l}
            </label>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => form.setValue("daysOfWeek", DAYS.map((d) => d.v), { shouldDirty: true })}>Mọi ngày</Button>
        </div>
        {err("daysOfWeek") && <p id="daysOfWeek-loi" role="alert" className="text-sm text-destructive">{err("daysOfWeek")}</p>}
      </fieldset>
      <FieldRow className="col-span-6">
        <Field label="Giờ bắt đầu" htmlFor="windowStart" required error={err("windowStart")}><Input id="windowStart" type="time" {...aria("windowStart")} {...form.register("windowStart")} /></Field>
        <Field label="Giờ kết thúc" htmlFor="windowEnd" required error={err("windowEnd")} hint="Nhỏ hơn giờ bắt đầu nghĩa là qua đêm."><Input id="windowEnd" type="time" {...aria("windowEnd")} {...form.register("windowEnd")} /></Field>
      </FieldRow>
      <FieldRow className="col-span-6">
        <Field label="Chu kỳ (phút)" htmlFor="intervalMinutes" required error={err("intervalMinutes")}><Input id="intervalMinutes" inputMode="numeric" {...aria("intervalMinutes")} {...form.register("intervalMinutes")} /></Field>
        <Field label="Ân hạn (phút)" htmlFor="graceMinutes" required error={err("graceMinutes")}><Input id="graceMinutes" inputMode="numeric" {...aria("graceMinutes")} {...form.register("graceMinutes")} /></Field>
        <Field label="Số ảnh tối thiểu" htmlFor="minPhotos" required error={err("minPhotos")}>
          <select id="minPhotos" className={selectClass} {...form.register("minPhotos")}><option value="1">1</option><option value="2">2</option></select>
        </Field>
      </FieldRow>
      <div className="col-span-6 sm:col-span-3"><Field label="Checklist" htmlFor="checklistTemplateId" required error={err("checklistTemplateId")}>
        <select id="checklistTemplateId" className={selectClass} {...aria("checklistTemplateId")} {...form.register("checklistTemplateId")}><option value="">Chọn…</option>{checklists.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
      </Field></div>
      <FieldRow className="col-span-6">
        <Field label="Hiệu lực từ" htmlFor="effectiveFrom" required error={err("effectiveFrom")}>
          <Controller control={form.control} name="effectiveFrom" render={({ field }) => (
            <DateInput id="effectiveFrom" name={field.name} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} onErrorChange={(m) => dates.report("effectiveFrom", m)} aria-required {...aria("effectiveFrom")} />
          )} />
        </Field>
        <Field label="Hiệu lực đến" htmlFor="effectiveTo" error={err("effectiveTo")}>
          <Controller control={form.control} name="effectiveTo" render={({ field }) => (
            <DateInput id="effectiveTo" name={field.name} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} onErrorChange={(m) => dates.report("effectiveTo", m)} {...aria("effectiveTo")} />
          )} />
        </Field>
      </FieldRow>
      <p data-testid="xem-truoc-o" aria-live="polite" className="col-span-6 rounded-md bg-muted px-3 py-2 text-sm">{preview}</p>
      <div className="col-span-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Lưu lịch tuần tra</Button></div>
    </form>
  );
}
