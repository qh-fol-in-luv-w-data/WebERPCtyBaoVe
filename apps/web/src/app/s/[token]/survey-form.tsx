"use client";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch, type Control, type FieldError, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { answerKey, publicSurveySchema, type PublicSurveyInput } from "@/lib/domain/survey-schema";
import type { SurveyQuestion } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { submitSurveyAction } from "./actions";

type Form = UseFormReturn<PublicSurveyInput>;
interface Props { token: string; questions: SurveyQuestion[]; sites: { id: string; name: string }[] }

function ErrorText({ id, error }: { id: string; error?: FieldError }) {
  return error ? <p id={id} role="alert" className="text-sm text-destructive">{error.message}</p> : null;
}

/** Một ô trả lời: câu toàn dự án có 1 ô, câu theo mục tiêu có 1 ô cho mỗi mục tiêu */
function Answer({ form, control, q, fieldKey, label, siteName }: { form: Form; control: Control<PublicSurveyInput>; q: SurveyQuestion; fieldKey: string; label: string; siteName?: string }) {
  const value = useWatch({ control, name: `answers.${fieldKey}.value` });
  const errors = form.formState.errors.answers?.[fieldKey];
  const valueId = `${fieldKey}-gia-tri`;
  const commentId = `${fieldKey}-van-de`;
  if (q.questionType === "text") {
    return (
      <div className="space-y-1"><Textarea id={valueId} rows={3} aria-label={label} aria-invalid={errors?.value ? true : undefined} aria-describedby={errors?.value ? `${valueId}-loi` : undefined} {...form.register(`answers.${fieldKey}.value`)} />
        <ErrorText id={`${valueId}-loi`} error={errors?.value as FieldError | undefined} /></div>
    );
  }
  const options = q.questionType === "pass_fail" ? [{ value: "pass", label: "Đạt" }, { value: "fail", label: "Không đạt" }] : ["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }));
  return (
    <div className="space-y-2">
      {siteName && <p aria-hidden className="text-sm">{siteName}</p>}
      <div role="radiogroup" aria-label={label} aria-invalid={errors?.value ? true : undefined} aria-describedby={errors?.value ? `${valueId}-loi` : undefined} className={cn("grid gap-2", q.questionType === "pass_fail" ? "grid-cols-2" : "grid-cols-5")}>
        {options.map((o) => (
          <label key={o.value} className="flex min-h-12 items-center justify-center rounded-md border border-input px-3 has-checked:border-primary has-checked:bg-accent has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" className="sr-only" value={o.value} {...form.register(`answers.${fieldKey}.value`)} />{o.label}
          </label>
        ))}
      </div>
      <ErrorText id={`${valueId}-loi`} error={errors?.value as FieldError | undefined} />
      {value === "fail" && (
        <div className="space-y-1"><label htmlFor={commentId} className="text-sm font-medium">Vấn đề chưa đạt{siteName && ` tại ${siteName}`}</label>
          <Textarea id={commentId} rows={2} aria-invalid={errors?.comment ? true : undefined} aria-describedby={errors?.comment ? `${commentId}-loi` : undefined} {...form.register(`answers.${fieldKey}.comment`)} />
          <ErrorText id={`${commentId}-loi`} error={errors?.comment as FieldError | undefined} /></div>
      )}
    </div>
  );
}

export function SurveyForm({ token, questions, sites }: Props) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(publicSurveySchema(questions, sites.map((s) => s.id)) as never) as unknown as Resolver<PublicSurveyInput>, [questions, sites]);
  const form = useForm<PublicSurveyInput>({
    resolver, defaultValues: { answers: Object.fromEntries(questions.flatMap((q) => (q.perSite ? sites.map((s) => s.id) : [null]).map((id) => [answerKey(q.id, id), { value: "", comment: "" }]))), generalComment: "" },
  });
  if (done) return <p role="status" className="surface-frame p-4">Đã nhận đánh giá của Quý khách. Các vấn đề chưa đạt đã chuyển tới người phụ trách để xử lý.</p>;
  return (
    <form noValidate className="space-y-8" onSubmit={form.handleSubmit(() => start(async () => {
      setFailure(null);
      const res = await submitSurveyAction(token, form.getValues());
      if (res.ok) setDone(true);
      else if (res.fieldErrors) Object.entries(res.fieldErrors).forEach(([k, m]) => form.setError(k as never, { message: m }));
      else setFailure(res.error);
    }))}>
      {questions.map((q) => (
        <fieldset key={q.id} data-testid="cau-khao-sat" className="space-y-3">
          <legend className="mb-2 font-medium">{q.seq}. {q.content}{!q.required && <span className="font-normal text-muted-foreground"> (không bắt buộc)</span>}{q.questionType === "rating" && <span className="block text-sm font-normal text-muted-foreground">1 là rất không hài lòng, 5 là rất hài lòng.</span>}</legend>
          {q.perSite ? sites.map((s) => <Answer key={s.id} form={form} control={form.control} q={q} fieldKey={answerKey(q.id, s.id)} label={`${q.content}, ${s.name}`} siteName={s.name} />)
            : <Answer form={form} control={form.control} q={q} fieldKey={answerKey(q.id, null)} label={q.content} />}
        </fieldset>
      ))}
      <div className="space-y-2"><label htmlFor="generalComment" className="font-medium">Ý kiến khác<span className="font-normal text-muted-foreground"> (không bắt buộc)</span></label><Textarea id="generalComment" rows={3} {...form.register("generalComment")} /></div>
      {failure && <p role="alert" className="text-destructive">{failure}</p>}
      {form.formState.isSubmitted && !form.formState.isValid && <p role="status" className="text-destructive">Còn câu chưa trả lời đúng. Xem các câu báo lỗi ở trên.</p>}
      <Button type="submit" disabled={pending} className="h-12 w-full text-base">{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Gửi đánh giá</Button>
    </form>
  );
}
