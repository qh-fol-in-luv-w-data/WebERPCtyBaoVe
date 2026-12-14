"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { selectClass } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { quizQuestionSchema } from "@/lib/domain/training-schema";
import type { QuestionType, QuizQuestion, QuizType } from "@/lib/domain/types";
import { addQuestionAction, publishCourseAction, removeLessonAction, removeQuestionAction, updateQuestionAction } from "../../actions";
import { useCourseSaved } from "./course-edit";
import { QUESTION_LABEL } from "./question-label";

interface Values { questionType: QuestionType; content: string; points: string; options: { content: string; isCorrect: boolean }[] }
const blank = () => ({ content: "", isCorrect: false });

interface FormProps { courseId: string; quizType: QuizType; question?: QuizQuestion }

function QuestionForm({ courseId, quizType, question }: FormProps) {
  const saved = useCourseSaved(courseId);
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(quizQuestionSchema as never) as unknown as Resolver<Values>, defaultValues: question
    ? { questionType: question.questionType, content: question.content, points: String(question.points), options: question.options.map((o) => ({ content: o.content, isCorrect: o.isCorrect })) }
    : { questionType: quizType === "checklist" ? "checklist" : "single", content: "", points: "1", options: [blank(), blank()] } });
  const options = useFieldArray({ control: form.control, name: "options" });
  const type = useWatch({ control: form.control, name: "questionType" });
  const { errors } = form.formState;
  const one = type === "single" || type === "true_false";
  const typeField = form.register("questionType");
  const groupError = errors.options?.root?.message ?? errors.options?.message;
  const submit = form.handleSubmit(() => start(async () => {
    const values = form.getValues() as unknown as Record<string, unknown>;
    const res = question ? await updateQuestionAction(courseId, question.id, values) : await addQuestionAction(courseId, values);
    if (!res.ok) { toast.error(Object.values(res.fieldErrors ?? {})[0] ?? res.error); return; }
    toast.success(question ? "Đã lưu câu hỏi" : "Đã thêm câu hỏi");
    close();
    saved(res.data);
  }));
  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Dạng câu hỏi" htmlFor="questionType" required>
          <select id="questionType" className={selectClass} {...typeField} onChange={(e) => {
            void typeField.onChange(e);
            options.replace(e.target.value === "true_false" ? [{ content: "Đúng", isCorrect: true }, { content: "Sai", isCorrect: false }] : form.getValues("options").map((o) => ({ ...o, isCorrect: false })));
          }}>{Object.entries(QUESTION_LABEL).filter(([v]) => quizType === "test" || v === "checklist").map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
        <Field label="Điểm" htmlFor="points" required error={errors.points?.message}><Input id="points" inputMode="numeric" aria-invalid={errors.points ? true : undefined} aria-describedby={errors.points ? "points-loi" : undefined} {...form.register("points")} /></Field>
      </div>
      <Field label="Câu hỏi" htmlFor="content" required error={errors.content?.message}><Textarea id="content" rows={2} aria-invalid={errors.content ? true : undefined} aria-describedby={errors.content ? "content-loi" : undefined} {...form.register("content")} /></Field>
      <fieldset className="space-y-2" aria-describedby={groupError ? "options-loi" : undefined}>
        <legend className="text-sm font-medium">{type === "checklist" ? "Các mục (đánh dấu mục bắt buộc)" : one ? "Phương án (đánh dấu 1 đáp án đúng)" : "Phương án (đánh dấu mọi đáp án đúng)"}</legend>
        {options.fields.map((f, i) => {
          const error = errors.options?.[i]?.content?.message;
          const { onChange, ...box } = form.register(`options.${i}.isCorrect`);
          return (
            <div key={f.id} className="space-y-1">
              <div className="flex items-center gap-2">
                <input type="checkbox" aria-label={`Phương án ${i + 1} là đáp án đúng`} className="size-5 shrink-0 accent-primary" {...box} onChange={(e) => {
                  // Dạng một đáp án: đánh dấu ô này thì bỏ các ô khác
                  if (one && e.target.checked) options.fields.forEach((_, k) => { if (k !== i) form.setValue(`options.${k}.isCorrect`, false); });
                  void onChange(e);
                }} />
                <Input aria-label={`Phương án ${i + 1}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `pa-${i}-loi` : undefined} {...form.register(`options.${i}.content`)} />
                {type !== "true_false" && <Button type="button" variant="ghost" size="icon" aria-label={`Bỏ phương án ${i + 1}`} disabled={options.fields.length <= 1} onClick={() => options.remove(i)}><Trash2 aria-hidden className="size-4" /></Button>}
              </div>
              {error && <p id={`pa-${i}-loi`} role="alert" className="text-[13px] text-destructive">{error}</p>}
            </div>
          );
        })}
        {groupError && <p id="options-loi" role="alert" className="text-[13px] text-destructive">{groupError}</p>}
        {type !== "true_false" && options.fields.length < 8 && <Button type="button" variant="outline" size="sm" onClick={() => options.append(blank())}><Plus aria-hidden className="size-4" />Thêm phương án</Button>}
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>{question ? "Lưu câu hỏi" : "Thêm câu hỏi"}</Button></div>
    </form>
  );
}

export function QuestionDialog(props: FormProps) {
  const { question } = props;
  return (
    <FormDialog size="sheet" title={question ? `Sửa câu ${question.seq}` : "Thêm câu hỏi"}
      trigger={question ? <Button variant="ghost" size="icon" aria-label={`Sửa câu ${question.seq}`}><Pencil aria-hidden className="size-4" /></Button> : <Button size="sm" variant="outline">Thêm câu hỏi</Button>}>
      <QuestionForm {...props} />
    </FormDialog>
  );
}

export function RemoveButton({ kind, courseId, itemId, name }: { kind: "lesson" | "question"; courseId: string; itemId: string; name: string }) {
  const saved = useCourseSaved(courseId);
  return <ConfirmDialog destructive title={kind === "lesson" ? "Xóa bài học?" : "Xóa câu hỏi?"} description={`Xóa ${name} khỏi khóa học. Kết quả đã có của học viên không đổi.`} confirmLabel="Xóa"
    trigger={<Button variant="ghost" size="icon" aria-label={`Xóa ${name}`}><Trash2 aria-hidden className="size-4" /></Button>}
    onConfirm={async () => {
      const res = await (kind === "lesson" ? removeLessonAction : removeQuestionAction)(courseId, itemId);
      if (res.ok) { toast.success("Đã xóa"); saved(res.data); } else toast.error(res.error);
    }} />;
}

export function PublishButton({ courseId }: { courseId: string }) {
  const router = useRouter();
  return <ConfirmDialog title="Phát hành khóa học?" description="Sau khi phát hành, khóa giao được cho nhân viên." confirmLabel="Phát hành" trigger={<Button>Phát hành</Button>}
    onConfirm={async () => { const res = await publishCourseAction(courseId); if (res.ok) { toast.success("Đã phát hành khóa học"); router.refresh(); } else toast.error(res.error); }} />;
}
