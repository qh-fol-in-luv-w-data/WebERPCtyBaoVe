"use client";
import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch, type FieldError, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ACTION_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WeeklyFormData } from "@/lib/data/weekly-reports";
import { formatDate } from "@/lib/domain/format";
import { addDays } from "@/lib/domain/time";
import type { WeeklyTemplateItem } from "@/lib/domain/types";
import { weeklySubmitSchema, type WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { cn } from "@/lib/utils";
import { saveWeeklyDraftAction, submitWeeklyReportAction } from "../actions";

type Form = UseFormReturn<WeeklyFormInput>;

function ErrorText({ id, error }: { id: string; error?: FieldError }) {
  return error ? <p id={id} role="alert" className="text-base text-destructive">{error.message}</p> : null;
}

/** Nhóm radio dạng nút cao 48px. Radio thật nằm trong <label> nên bàn phím và trình đọc màn hình dùng được. */
function Choice({ name, label, options, value, onChange, disabled = [], error, columns }: {
  name: string; label: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; disabled?: string[]; error?: FieldError; columns: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} aria-describedby={error ? `${name}-loi` : undefined} aria-invalid={error ? true : undefined} className="space-y-1">
      <div className={cn("grid gap-2", columns)}>
        {options.map((o) => (
          <label key={o.value} className={cn("flex min-h-12 items-center justify-center rounded-md border border-input px-3 text-center has-checked:border-primary has-checked:bg-accent has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring", disabled.includes(o.value) && "opacity-50")}>
            <input type="radio" className="sr-only" name={name} value={o.value} checked={value === o.value} disabled={disabled.includes(o.value)} onChange={() => onChange(o.value)} />{o.label}
          </label>
        ))}
      </div>
      <ErrorText id={`${name}-loi`} error={error} />
    </div>
  );
}

function TemplateItem({ item, form }: { item: WeeklyTemplateItem; form: Form }) {
  const path = `answers.${item.id}.value` as const;
  const notePath = `answers.${item.id}.note` as const;
  const value = useWatch({ control: form.control, name: path });
  const errors = form.formState.errors.answers?.[item.id];
  const error = errors?.value as FieldError | undefined;
  const label = `${item.seq}. ${item.content}`;
  const optional = !item.required && <span className="font-normal text-muted-foreground"> (không bắt buộc)</span>;
  if (item.itemType === "checkbox" || item.itemType === "rating") {
    const options = item.itemType === "checkbox" ? [{ value: "ok", label: "Đạt" }, { value: "not_ok", label: "Không đạt" }] : ["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }));
    return (
      <div className="space-y-2">
        <p className="font-medium">{label}{optional}</p>
        {item.itemType === "rating" && <p className="text-sm text-muted-foreground">1 là kém, 5 là rất tốt.</p>}
        <Choice name={path} label={label} options={options} value={value ?? ""} columns={item.itemType === "checkbox" ? "grid-cols-2" : "grid-cols-5"} error={error}
          onChange={(v) => form.setValue(path, v, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })} />
        {value === "not_ok" && (
          <div className="space-y-1"><label htmlFor={notePath} className="text-sm font-medium">Ghi rõ chỗ chưa đạt</label>
            <Textarea id={notePath} rows={2} aria-invalid={errors?.note ? true : undefined} aria-describedby={errors?.note ? `${notePath}-loi` : undefined} {...form.register(notePath)} />
            <ErrorText id={`${notePath}-loi`} error={errors?.note as FieldError | undefined} /></div>
        )}
      </div>
    );
  }
  const common = { id: path, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${path}-loi` : undefined, ...form.register(path) } as const;
  return (
    <div className="space-y-2">
      <label htmlFor={path} className="font-medium">{label}{optional}</label>
      {item.itemType === "number" ? <Input inputMode="numeric" className="h-12 text-base" {...common} /> : <Textarea rows={3} {...common} />}
      <ErrorText id={`${path}-loi`} error={error} />
    </div>
  );
}

export function WeeklyForm({ form: data }: { form: WeeklyFormData }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const resolver = useMemo(() => zodResolver(weeklySubmitSchema(data.items, data.backlog.map((b) => b.item.id)) as never) as unknown as Resolver<WeeklyFormInput>, [data.items, data.backlog]);
  const form = useForm<WeeklyFormInput>({ resolver, defaultValues: data.values });
  const added = useFieldArray({ control: form.control, name: "newItems" });
  const backlog = useWatch({ control: form.control, name: "backlog" });

  const run = (action: typeof saveWeeklyDraftAction | typeof submitWeeklyReportAction, message: string, leave: boolean) => start(async () => {
    const res = await action(data.weekStart, form.getValues());
    if (!res.ok) {
      const entries = Object.entries(res.fieldErrors ?? {});
      entries.forEach(([k, m], i) => form.setError(k as never, { message: m }, { shouldFocus: i === 0 }));
      if (entries.length === 0) toast.error(res.error);
      return;
    }
    toast.success(message);
    if (leave) router.push("/m/bao-cao-tuan"); else router.refresh();
  });
  const count = Object.keys(form.formState.errors).length;

  return (
    <form noValidate className="space-y-6" onSubmit={form.handleSubmit(() => run(submitWeeklyReportAction, "Đã nộp báo cáo tuần", true))}>
      <section aria-labelledby="muc-kiem-tra" className="space-y-5">
        <h2 id="muc-kiem-tra" className="text-base font-semibold">Tình hình trong tuần</h2>
        {data.items.map((it) => <TemplateItem key={it.id} item={it} form={form} />)}
      </section>
      <section aria-labelledby="ton-dong" className="space-y-3">
        <h2 id="ton-dong" className="text-base font-semibold">Việc tồn đọng ({data.backlog.length})</h2>
        {data.backlog.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Không còn việc nào tồn đọng.</p> : data.backlog.map(({ item, canClose }, i) => {
          const errors = form.formState.errors.backlog?.[i];
          const decision = backlog[i]?.decision ?? "";
          const noteId = `backlog.${i}.note` as const;
          return (
            <div key={item.id} data-testid={`ton-dong-${item.code}`} className="surface-frame space-y-3 p-4">
              <div className="space-y-1">
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.code} · {item.assigneeName} · Hạn {formatDate(item.dueDate)}</p>
                <p className="flex flex-wrap gap-x-3 text-sm"><StatusChip size="lg" {...ACTION_STATUS_META[item.status]} />{item.overdue && <StatusChip size="lg" {...OVERDUE_META} />}{item.carriedWeeks > 0 && <span className="text-warning-fg">Tồn {item.carriedWeeks} tuần</span>}</p>
              </div>
              <Choice name={`backlog.${i}.decision`} label={`Cách xử lý ${item.title}`} value={decision} columns="grid-cols-2" disabled={canClose ? [] : ["done"]} error={errors?.decision as FieldError | undefined}
                options={[{ value: "done", label: "Đã xử lý xong" }, { value: "carry", label: "Chuyển tuần sau" }]}
                onChange={(v) => form.setValue(`backlog.${i}.decision`, v as "done" | "carry", { shouldDirty: true, shouldValidate: form.formState.isSubmitted })} />
              {!canClose && <p className="text-sm text-muted-foreground">{item.status === "pending_confirm" ? "Bạn đã báo xong việc này. Việc còn trong tồn đọng tới khi quản lý xác nhận." : "Việc giao cho người khác nên chỉ chuyển tuần được."}</p>}
              {item.sourceType === "survey" && decision === "done" && <p className="text-sm text-muted-foreground">Việc từ khảo sát: quản lý xác nhận thì việc mới đóng.</p>}
              {decision !== "" && (
                <div className="space-y-1"><label htmlFor={noteId} className="text-sm font-medium">{decision === "done" ? "Kết quả xử lý" : "Lý do chuyển tuần"}</label>
                  <Textarea id={noteId} rows={2} aria-invalid={errors?.note ? true : undefined} aria-describedby={errors?.note ? `${noteId}-loi` : undefined} {...form.register(noteId)} />
                  <ErrorText id={`${noteId}-loi`} error={errors?.note as FieldError | undefined} /></div>
              )}
            </div>
          );
        })}
      </section>
      <section aria-labelledby="viec-moi" className="space-y-3">
        <h2 id="viec-moi" className="text-base font-semibold">Việc cần xử lý tuần sau</h2>
        {added.fields.map((f, i) => {
          const errors = form.formState.errors.newItems?.[i];
          return (
            <fieldset key={f.id} className="surface-frame space-y-3 p-4">
              <legend className="sr-only">Việc mới {i + 1}</legend>
              <div className="space-y-1"><label htmlFor={`newItems.${i}.title`} className="text-sm font-medium">Nội dung việc {i + 1}</label>
                <Input id={`newItems.${i}.title`} className="h-12 text-base" aria-invalid={errors?.title ? true : undefined} aria-describedby={errors?.title ? `viec-${i}-loi` : undefined} {...form.register(`newItems.${i}.title`)} />
                <ErrorText id={`viec-${i}-loi`} error={errors?.title} /></div>
              <div className="space-y-1"><label htmlFor={`newItems.${i}.dueDate`} className="text-sm font-medium">Hạn xử lý việc {i + 1}</label>
                <Controller control={form.control} name={`newItems.${i}.dueDate`} render={({ field }) => (
                  <DateInput id={`newItems.${i}.dueDate`} className="[&_button]:size-12 [&_input]:h-12 [&_input]:pr-12 [&_input]:text-base" value={field.value} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} aria-invalid={errors?.dueDate ? true : undefined} aria-describedby={errors?.dueDate ? `han-${i}-loi` : undefined} />
                )} />
                <ErrorText id={`han-${i}-loi`} error={errors?.dueDate} /></div>
              <Button type="button" variant="ghost" className="h-12" onClick={() => added.remove(i)}><Trash2 aria-hidden className="size-4" />Bỏ việc {i + 1}</Button>
            </fieldset>
          );
        })}
        <Button type="button" variant="outline" className="h-12 w-full text-base" disabled={added.fields.length >= 10} onClick={() => added.append({ title: "", dueDate: addDays(data.today, 7) })}><Plus aria-hidden className="size-4" />Thêm việc mới</Button>
      </section>
      <div className="space-y-2">
        <label htmlFor="recommendation" className="font-medium">Đề xuất, kiến nghị<span className="font-normal text-muted-foreground"> (không bắt buộc)</span></label>
        <Textarea id="recommendation" rows={3} {...form.register("recommendation")} />
      </div>
      <div className="space-y-2">
        {form.formState.isSubmitted && count > 0 && <p role="status" className="text-base text-destructive">Còn mục chưa đúng. Xem các mục báo lỗi ở trên.</p>}
        <Button type="submit" disabled={pending} className="h-14 w-full text-base">{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Nộp báo cáo</Button>
        <Button type="button" variant="outline" disabled={pending} className="h-12 w-full text-base" onClick={() => run(saveWeeklyDraftAction, "Đã lưu nháp", false)}>Lưu nháp</Button>
      </div>
    </form>
  );
}
