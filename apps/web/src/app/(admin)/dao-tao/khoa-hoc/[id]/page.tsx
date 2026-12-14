import Link from "next/link";
import { Pencil } from "lucide-react";
import { COURSE_STATUS_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getCourse, learnerOptions } from "@/lib/data/training-admin";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { Lesson } from "@/lib/domain/types";
import { addLessonAction, assignCourseAction, quizSettingsAction, updateCourseAction, updateLessonAction } from "../../actions";
import { AssignDialog } from "../../assign-dialog";
import { LearnerTable } from "../../tables";
import { asOptions, CATEGORY_LABEL, LESSON_LABEL, QUIZ_TYPE_LABEL, YES_NO } from "../../training-tabs";
import { CourseForm } from "./course-edit";
import { PublishButton, QuestionDialog, RemoveButton } from "./question-form";
import { QUESTION_LABEL } from "./question-label";

export const metadata = { title: "Chi tiết khóa học" };

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("training.read");
  const d = guardPage(() => getCourse(ctx, decodeURIComponent(id)));
  const { course: c, quiz: q, canManage } = d;
  const latest = d.versions[0]!;
  const current = d.versions.find((v) => v.id === c.id)!;
  // Bản cũ chỉ để xem; bản đang dùng đã có người học thì báo trước là sửa sẽ tạo phiên bản mới (Q15)
  const note = d.latestId !== c.id
    ? <p role="note" className="rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">Đây là phiên bản {c.version}, chỉ để xem. <Link className="underline" href={`/dao-tao/khoa-hoc/${d.latestId}`}>Mở phiên bản {latest.version}</Link></p>
    : canManage && d.status === "published" && current.learners > 0
      ? <p className="text-sm text-muted-foreground">Phiên bản này đã có {current.learners} lượt học. Sửa nội dung sẽ tạo phiên bản {c.version + 1}; người đã giao giữ phiên bản {c.version}.</p> : null;
  const header = <RecordHeader title={c.name} subtitle={<><span className="font-mono">{c.code}</span> · {CATEGORY_LABEL[c.category]}</>} chips={<StatusChip {...COURSE_STATUS_META[d.status]} />}
    actions={!canManage ? undefined : d.status === "published" ? <AssignDialog title={`Giao khóa ${c.name}`} label="Giao khóa" options={learnerOptions(ctx)} defaultDue={addDays(toVnDate(ctx.now), 14)} action={assignCourseAction.bind(null, c.id)} /> : <PublishButton courseId={c.id} />} />;
  const info = (
    <SectionCard id="thong-tin" title="Thông tin chung" action={canManage ? (
      <FormDialog title="Sửa thông tin khóa" trigger={<Button size="sm" variant="outline">Sửa thông tin</Button>}>
        <CourseForm courseId={c.id} schemaKey="trainingCourse" submitLabel="Lưu" successMessage="Đã lưu thông tin khóa" defaults={{ code: c.code, name: c.name, category: c.category, description: c.description }} action={updateCourseAction.bind(null, c.id)}
          fields={[{ name: "code", label: "Mã khóa", type: "text", required: true, hint: "2 chữ cái và 2 chữ số, ví dụ PC02" }, { name: "category", label: "Nhóm nội dung", type: "select", required: true, options: asOptions(CATEGORY_LABEL) }, { name: "name", label: "Tên khóa học", type: "text", required: true, span: 6 }, { name: "description", label: "Mô tả", type: "textarea" }]} />
      </FormDialog>
    ) : undefined}>{note}<DefinitionList items={[
      { label: "Mã khóa", value: c.code }, { label: "Phiên bản", value: d.versions.length === 1 ? String(c.version) : <ul>{d.versions.map((v) => <li key={v.id}>{v.id === c.id ? <strong>{v.version} (đang xem)</strong> : <Link className="text-accent-foreground underline" href={`/dao-tao/khoa-hoc/${v.id}`}>{v.version}</Link>} · {v.learners} lượt học</li>)}</ul> }, { label: "Nhóm nội dung", value: CATEGORY_LABEL[c.category] }, { label: "Mô tả", value: c.description || null },
      { label: "Thuộc lộ trình", value: d.paths.length ? <ul>{d.paths.map((p) => <li key={p.id}><Link className="text-accent-foreground underline" href={`/dao-tao/lo-trinh/${p.id}`}>{p.name}</Link></li>)}</ul> : "Chưa thuộc lộ trình nào" },
    ]} /></SectionCard>
  );
  const lessonForm = (l?: Lesson) => (
    <CourseForm courseId={c.id} schemaKey="lesson" submitLabel={l ? "Lưu bài" : "Thêm bài"} successMessage={l ? "Đã lưu bài học" : "Đã thêm bài học"} action={l ? updateLessonAction.bind(null, c.id, l.id) : addLessonAction.bind(null, c.id)}
      defaults={{ title: l?.title ?? "", contentType: l?.contentType ?? "text", body: l?.body ?? "", fileName: l?.file?.name ?? "", minReadSeconds: String(l?.minReadSeconds ?? 30) }}
      fields={[{ name: "title", label: "Tên bài", type: "text", required: true, span: 6 }, { name: "contentType", label: "Loại nội dung", type: "select", required: true, options: asOptions(LESSON_LABEL), hint: "Hình ảnh: bản demo tạo ảnh mẫu ghi tên bài." }, { name: "minReadSeconds", label: "Đọc tối thiểu (giây)", type: "number", required: true },
        { name: "body", label: "Nội dung", type: "textarea", hint: "Bắt buộc với bài đọc" }, { name: "fileName", label: "Tên tệp", type: "text", hint: "Bắt buộc với PDF và video. Bản demo không lưu tệp.", span: 6 }]} />
  );
  const lessons = (
    <SectionCard id="bai-hoc" title={`Bài học (${d.lessons.length})`} action={canManage ? (
      <FormDialog size="sheet" title="Thêm bài học" trigger={<Button size="sm" variant="outline">Thêm bài học</Button>}>{lessonForm()}</FormDialog>
    ) : undefined}>
      {note}
      {d.lessons.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có bài học.</p> : <ol className="divide-y">{d.lessons.map((l) => (
        <li key={l.id} data-testid="bai-hoc-item" className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0"><p className="font-medium">{l.seq}. {l.title}</p><p className="text-sm text-muted-foreground">{LESSON_LABEL[l.contentType]} · đọc tối thiểu {l.minReadSeconds} giây{l.file && ` · ${l.file.name}`}</p>{l.body && <p className="mt-1 line-clamp-2 max-w-prose text-sm">{l.body}</p>}</div>
          {canManage && <div className="flex shrink-0">
            <FormDialog size="sheet" title={`Sửa bài ${l.seq}`} trigger={<Button variant="ghost" size="icon" aria-label={`Sửa ${l.title}`}><Pencil aria-hidden className="size-4" /></Button>}>{lessonForm(l)}</FormDialog>
            <RemoveButton kind="lesson" courseId={c.id} itemId={l.id} name={l.title} />
          </div>}
        </li>
      ))}</ol>}
    </SectionCard>
  );
  const settings = canManage && (
    <FormDialog title={q ? "Cài đặt bài kiểm tra" : "Tạo bài kiểm tra"} trigger={<Button size="sm" variant="outline">{q ? "Cài đặt" : "Tạo bài kiểm tra"}</Button>}>
      <CourseForm courseId={c.id} schemaKey="quizSettings" submitLabel="Lưu" successMessage="Đã lưu bài kiểm tra" action={quizSettingsAction.bind(null, c.id)}
        defaults={{ quizType: q?.quizType ?? "test", title: q?.title ?? `Kiểm tra: ${c.name}`, passScore: String(q?.passScore ?? 70), maxAttempts: String(q?.maxAttempts ?? 3), timeLimitMin: q?.timeLimitMin ? String(q.timeLimitMin) : "", shuffleQuestions: q && !q.shuffleQuestions ? "khong" : "co" }}
        fields={[{ name: "title", label: "Tên bài kiểm tra", type: "text", required: true, span: 6 }, { name: "quizType", label: "Loại", type: "select", required: true, options: asOptions(QUIZ_TYPE_LABEL) }, { name: "passScore", label: "Điểm đạt (trên 100)", type: "number", required: true }, { name: "maxAttempts", label: "Số lượt làm", type: "number", required: true },
          { name: "timeLimitMin", label: "Thời gian (phút)", type: "number", hint: "Bỏ trống nếu không giới hạn" }, { name: "shuffleQuestions", label: "Xáo trộn câu hỏi", type: "select", required: true, options: YES_NO }]} />
    </FormDialog>
  );
  const quiz = (
    <SectionCard id="kiem-tra" title={q?.title ?? "Bài kiểm tra"} description={q ? `${QUIZ_TYPE_LABEL[q.quizType]} · ${q.questions.length} câu · đạt từ ${q.passScore} điểm · ${q.maxAttempts} lượt · ${q.timeLimitMin ? `${q.timeLimitMin} phút` : "không giới hạn giờ"}` : undefined}
      action={canManage ? <div className="flex gap-2">{settings}{q && <QuestionDialog courseId={c.id} quizType={q.quizType} />}</div> : undefined}>
      {note}
      {!q ? <p className="text-sm text-muted-foreground">Khóa chưa có bài kiểm tra. Học xong mọi bài là hoàn thành khóa.</p> : q.questions.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có câu hỏi.</p> : <ol className="divide-y">{q.questions.map((x) => (
        <li key={x.id} data-testid="cau-hoi-item" className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0 space-y-1"><p className="font-medium">{x.seq}. {x.content}</p><p className="text-sm text-muted-foreground">{QUESTION_LABEL[x.questionType]} · {x.points} điểm</p>
            <ul className="text-sm">{x.options.map((o) => <li key={o.id} className={o.isCorrect ? "font-medium" : "text-muted-foreground"}>{o.content}{o.isCorrect && " (đúng)"}</li>)}</ul></div>
          {canManage && <div className="flex shrink-0"><QuestionDialog courseId={c.id} quizType={q.quizType} question={x} /><RemoveButton kind="question" courseId={c.id} itemId={x.id} name={`câu ${x.seq}`} /></div>}
        </li>
      ))}</ol>}
    </SectionCard>
  );
  return <RecordLayout header={header} activity={d.activity} users={d.userNames} tabs={[
    { value: "thong-tin", label: "Thông tin chung", content: info }, { value: "noi-dung", label: "Nội dung", content: lessons }, { value: "kiem-tra", label: "Bài kiểm tra", content: quiz },
    { value: "hoc-vien", label: "Học viên & kết quả", content: <LearnerTable rows={d.learners} /> },
  ]} />;
}
