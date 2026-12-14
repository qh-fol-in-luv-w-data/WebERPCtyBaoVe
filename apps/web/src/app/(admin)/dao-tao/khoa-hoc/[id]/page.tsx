import Link from "next/link";
import { COURSE_STATUS_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getCourse, learnerOptions } from "@/lib/data/training-admin";
import { addDays, toVnDate } from "@/lib/domain/time";
import { addLessonAction, assignCourseAction, quizSettingsAction } from "../../actions";
import { AssignDialog } from "../../assign-dialog";
import { LearnerTable } from "../../tables";
import { asOptions, CATEGORY_LABEL, LESSON_LABEL, YES_NO } from "../../training-tabs";
import { PublishButton, QuestionDialog, RemoveButton } from "./question-form";
import { QUESTION_LABEL } from "./question-label";

export const metadata = { title: "Chi tiết khóa học" };

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("training.read");
  const d = guardPage(() => getCourse(ctx, decodeURIComponent(id)));
  const { course: c, quiz: q, canManage } = d;
  const header = <RecordHeader title={c.name} subtitle={<><span className="font-mono">{c.code}</span> · {CATEGORY_LABEL[c.category]}</>} chips={<StatusChip {...COURSE_STATUS_META[d.status]} />}
    actions={!canManage ? undefined : d.status === "published" ? <AssignDialog title={`Giao khóa ${c.name}`} label="Giao khóa" options={learnerOptions(ctx)} defaultDue={addDays(toVnDate(ctx.now), 14)} action={assignCourseAction.bind(null, c.id)} /> : <PublishButton courseId={c.id} />} />;
  const info = (
    <SectionCard id="thong-tin" title="Thông tin chung"><DefinitionList items={[
      { label: "Mã khóa", value: c.code }, { label: "Phiên bản", value: String(c.version) }, { label: "Nhóm nội dung", value: CATEGORY_LABEL[c.category] }, { label: "Mô tả", value: c.description || null },
      { label: "Thuộc lộ trình", value: d.paths.length ? <ul>{d.paths.map((p) => <li key={p.id}><Link className="text-accent-foreground underline" href={`/dao-tao/lo-trinh/${p.id}`}>{p.name}</Link></li>)}</ul> : "Chưa thuộc lộ trình nào" },
    ]} /></SectionCard>
  );
  const lessons = (
    <SectionCard id="bai-hoc" title={`Bài học (${d.lessons.length})`} action={canManage ? (
      <FormDialog size="sheet" title="Thêm bài học" trigger={<Button size="sm" variant="outline">Thêm bài học</Button>}>
        <SchemaForm schemaKey="lesson" submitLabel="Thêm bài" successMessage="Đã thêm bài học" defaults={{ title: "", contentType: "text", body: "", fileName: "", minReadSeconds: "30" }} action={addLessonAction.bind(null, c.id)}
          fields={[{ name: "title", label: "Tên bài", type: "text", required: true, span: 6 }, { name: "contentType", label: "Loại nội dung", type: "select", required: true, options: asOptions(LESSON_LABEL).filter((o) => o.value !== "image") }, { name: "minReadSeconds", label: "Đọc tối thiểu (giây)", type: "number", required: true },
            { name: "body", label: "Nội dung", type: "textarea", hint: "Bắt buộc với bài đọc" }, { name: "fileName", label: "Tên tệp", type: "text", hint: "Bắt buộc với PDF và video. Bản demo không lưu tệp.", span: 6 }]} />
      </FormDialog>
    ) : undefined}>
      {d.lessons.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có bài học.</p> : <ol className="divide-y">{d.lessons.map((l) => (
        <li key={l.id} data-testid="bai-hoc-item" className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0"><p className="font-medium">{l.seq}. {l.title}</p><p className="text-sm text-muted-foreground">{LESSON_LABEL[l.contentType]} · đọc tối thiểu {l.minReadSeconds} giây{l.file && ` · ${l.file.name}`}</p>{l.body && <p className="mt-1 line-clamp-2 max-w-prose text-sm">{l.body}</p>}</div>
          {canManage && <RemoveButton kind="lesson" courseId={c.id} itemId={l.id} name={l.title} />}
        </li>
      ))}</ol>}
    </SectionCard>
  );
  const settings = canManage && (
    <FormDialog title={q ? "Cài đặt bài kiểm tra" : "Tạo bài kiểm tra"} trigger={<Button size="sm" variant="outline">{q ? "Cài đặt" : "Tạo bài kiểm tra"}</Button>}>
      <SchemaForm schemaKey="quizSettings" submitLabel="Lưu" successMessage="Đã lưu bài kiểm tra" action={quizSettingsAction.bind(null, c.id)}
        defaults={{ title: q?.title ?? `Kiểm tra: ${c.name}`, passScore: String(q?.passScore ?? 70), maxAttempts: String(q?.maxAttempts ?? 3), timeLimitMin: q?.timeLimitMin ? String(q.timeLimitMin) : "", shuffleQuestions: q && !q.shuffleQuestions ? "khong" : "co" }}
        fields={[{ name: "title", label: "Tên bài kiểm tra", type: "text", required: true, span: 6 }, { name: "passScore", label: "Điểm đạt (trên 100)", type: "number", required: true }, { name: "maxAttempts", label: "Số lượt làm", type: "number", required: true },
          { name: "timeLimitMin", label: "Thời gian (phút)", type: "number", hint: "Bỏ trống nếu không giới hạn" }, { name: "shuffleQuestions", label: "Xáo trộn câu hỏi", type: "select", required: true, options: YES_NO }]} />
    </FormDialog>
  );
  const quiz = (
    <SectionCard id="kiem-tra" title={q?.title ?? "Bài kiểm tra"} description={q ? `${q.questions.length} câu · đạt từ ${q.passScore} điểm · ${q.maxAttempts} lượt · ${q.timeLimitMin ? `${q.timeLimitMin} phút` : "không giới hạn giờ"}` : undefined}
      action={canManage ? <div className="flex gap-2">{settings}{q && <QuestionDialog courseId={c.id} />}</div> : undefined}>
      {!q ? <p className="text-sm text-muted-foreground">Khóa chưa có bài kiểm tra. Học xong mọi bài là hoàn thành khóa.</p> : q.questions.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có câu hỏi.</p> : <ol className="divide-y">{q.questions.map((x) => (
        <li key={x.id} data-testid="cau-hoi-item" className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0 space-y-1"><p className="font-medium">{x.seq}. {x.content}</p><p className="text-sm text-muted-foreground">{QUESTION_LABEL[x.questionType]} · {x.points} điểm</p>
            <ul className="text-sm">{x.options.map((o) => <li key={o.id} className={o.isCorrect ? "font-medium" : "text-muted-foreground"}>{o.content}{o.isCorrect && " (đúng)"}</li>)}</ul></div>
          {canManage && <RemoveButton kind="question" courseId={c.id} itemId={x.id} name={`câu ${x.seq}`} />}
        </li>
      ))}</ol>}
    </SectionCard>
  );
  return <RecordLayout header={header} activity={d.activity} users={d.userNames} tabs={[
    { value: "thong-tin", label: "Thông tin chung", content: info }, { value: "noi-dung", label: "Nội dung", content: lessons }, { value: "kiem-tra", label: "Bài kiểm tra", content: quiz },
    { value: "hoc-vien", label: "Học viên & kết quả", content: <LearnerTable rows={d.learners} /> },
  ]} />;
}
