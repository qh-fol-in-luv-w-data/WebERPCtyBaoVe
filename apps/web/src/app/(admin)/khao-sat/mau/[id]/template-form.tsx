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
import { SURVEY_QUESTION_LABEL } from "@/lib/domain/survey";
import { surveyTemplateSchema } from "@/lib/domain/survey-schema";
import type { SurveyQuestionType } from "@/lib/domain/types";
import { saveTemplateAction } from "../../actions";

interface Values { name: string; questions: { questionType: SurveyQuestionType; content: string; perSite: boolean; required: boolean }[] }

export function TemplateForm({ id, ...defaults }: Values & { id: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(surveyTemplateSchema as never) as unknown as Resolver<Values>, defaultValues: defaults });
  const list = useFieldArray({ control: form.control, name: "questions" });
  const { errors, isDirty } = form.formState;
  useUnsavedWarning(isDirty && !pending);
  const groupError = errors.questions?.root?.message ?? errors.questions?.message;
  const submit = form.handleSubmit(() => start(async () => {
    const res = await saveTemplateAction(id, form.getValues() as unknown as Record<string, unknown>);
    if (!res.ok) { toast.error(res.fieldErrors?.questions ?? res.error); return; }
    toast.success(`Đã lưu mẫu phiên bản ${res.data.version}`);
    form.reset(form.getValues());
    if (res.data.id === id) router.refresh(); else router.replace(`/khao-sat/mau/${res.data.id}`);
  }));
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <Field label="Tên mẫu" htmlFor="name" required error={errors.name?.message} className="max-w-xl"><Input id="name" aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "name-loi" : undefined} {...form.register("name")} /></Field>
      <ol className="surface-frame divide-y">
        {list.fields.map((f, i) => {
          const error = errors.questions?.[i]?.content?.message;
          return (
            <li key={f.id} data-testid="cau-hoi-mau" className="grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_180px_auto_auto] lg:items-end">
              <Field label={`Câu ${i + 1}`} htmlFor={`cau-${i}`} required error={error}><Input id={`cau-${i}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `cau-${i}-loi` : undefined} {...form.register(`questions.${i}.content`)} /></Field>
              <Field label={`Kiểu trả lời câu ${i + 1}`} htmlFor={`kieu-${i}`} required><select id={`kieu-${i}`} className={selectClass} {...form.register(`questions.${i}.questionType`)}>{Object.entries(SURVEY_QUESTION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <div className="flex h-10 items-center gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" {...form.register(`questions.${i}.perSite`)} />Hỏi từng mục tiêu</label>
                <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" {...form.register(`questions.${i}.required`)} />Bắt buộc</label>
              </div>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa câu ${i + 1} lên`} disabled={i === 0} onClick={() => list.move(i, i - 1)}><ArrowUp aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa câu ${i + 1} xuống`} disabled={i === list.fields.length - 1} onClick={() => list.move(i, i + 1)}><ArrowDown aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Xóa câu ${i + 1}`} disabled={list.fields.length === 1} onClick={() => list.remove(i)}><Trash2 aria-hidden className="size-4" /></Button>
              </div>
            </li>
          );
        })}
      </ol>
      {groupError && <p role="alert" className="text-sm text-destructive">{groupError}</p>}
      <Button type="button" variant="outline" disabled={list.fields.length >= 20} onClick={() => list.append({ questionType: "pass_fail", content: "", perSite: false, required: true })}><Plus aria-hidden className="size-4" />Thêm câu hỏi</Button>
      <StickySaveBar visible={isDirty} saving={pending} submitLabel="Lưu mẫu" onCancel={() => form.reset(defaults)} />
    </form>
  );
}
