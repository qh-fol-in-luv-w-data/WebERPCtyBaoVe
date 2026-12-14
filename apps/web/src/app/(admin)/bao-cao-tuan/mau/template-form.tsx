"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WeeklyItemType } from "@/lib/domain/types";
import { weeklyTemplateSchema } from "@/lib/domain/weekly-schema";
import { updateWeeklyTemplateAction } from "../actions";

const TYPES: Record<WeeklyItemType, string> = { checkbox: "Đạt / Không đạt", number: "Số", rating: "Mức 1–5", text: "Đoạn chữ" };
interface Values { name: string; items: { itemType: WeeklyItemType; content: string; required: boolean }[] }

export function TemplateForm(defaults: Values) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(weeklyTemplateSchema as never) as unknown as Resolver<Values>, defaultValues: defaults });
  const items = useFieldArray({ control: form.control, name: "items" });
  const { errors, isDirty } = form.formState;
  useUnsavedWarning(isDirty && !pending);
  const submit = form.handleSubmit(() => start(async () => {
    const res = await updateWeeklyTemplateAction(form.getValues() as unknown as Record<string, unknown>);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(`Đã lưu mẫu phiên bản ${res.data.version}`);
    form.reset(form.getValues());
    router.refresh();
  }));
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <Field label="Tên mẫu" htmlFor="name" required error={errors.name?.message} className="max-w-xl"><Input id="name" aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "name-loi" : undefined} {...form.register("name")} /></Field>
      <ol className="surface-frame divide-y">
        {items.fields.map((f, i) => {
          const error = errors.items?.[i]?.content?.message;
          return (
            <li key={f.id} data-testid="muc-mau" className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_180px_auto_auto] md:items-end">
              <Field label={`Mục ${i + 1}`} htmlFor={`muc-${i}`} required error={error}><Input id={`muc-${i}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `muc-${i}-loi` : undefined} {...form.register(`items.${i}.content`)} /></Field>
              <Field label={`Kiểu trả lời mục ${i + 1}`} htmlFor={`kieu-${i}`} required><select id={`kieu-${i}`} className={selectClass} {...form.register(`items.${i}.itemType`)}>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" {...form.register(`items.${i}.required`)} />Bắt buộc</label>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa mục ${i + 1} lên`} disabled={i === 0} onClick={() => items.move(i, i - 1)}><ArrowUp aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa mục ${i + 1} xuống`} disabled={i === items.fields.length - 1} onClick={() => items.move(i, i + 1)}><ArrowDown aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Xóa mục ${i + 1}`} disabled={items.fields.length === 1} onClick={() => items.remove(i)}><Trash2 aria-hidden className="size-4" /></Button>
              </div>
            </li>
          );
        })}
      </ol>
      <Button type="button" variant="outline" disabled={items.fields.length >= 30} onClick={() => items.append({ itemType: "checkbox", content: "", required: true })}><Plus aria-hidden className="size-4" />Thêm mục</Button>
      <StickySaveBar visible={isDirty} saving={pending} submitLabel="Lưu mẫu" onCancel={() => form.reset(defaults)} />
    </form>
  );
}
