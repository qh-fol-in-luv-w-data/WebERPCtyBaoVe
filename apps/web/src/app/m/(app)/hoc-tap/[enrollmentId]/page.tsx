import Link from "next/link";
import { ChevronRight, CircleCheck, Lock } from "lucide-react";
import { ENROLLMENT_STATUS_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { myCourse } from "@/lib/data/training-learn";
import { formatDate } from "@/lib/domain/format";
import type { LessonType } from "@/lib/domain/types";
import { StartQuiz } from "./start-quiz";

export const metadata = { title: "Khóa học" };

const TYPE: Record<LessonType, string> = { text: "Bài đọc", pdf: "Tài liệu PDF", video: "Video", image: "Hình ảnh" };

export default async function CoursePage({ params }: { params: Promise<{ enrollmentId: string }> }) {
  const { enrollmentId } = await params;
  const ctx = await getCtx("training.learn");
  const c = guardPage(() => myCourse(ctx, decodeURIComponent(enrollmentId)));
  const q = c.quiz;
  return (
    <>
      <div className="space-y-1">
        <Link href="/m/hoc-tap" className="inline-flex min-h-12 items-center text-accent-foreground underline">Học tập</Link>
        <h1 className="text-xl font-bold">{c.courseName}</h1>
        <p className="text-muted-foreground">{c.description}</p>
        <StatusChip size="lg" {...ENROLLMENT_STATUS_META[c.status]} detail={c.bestScore === null ? undefined : `${c.bestScore} điểm`} />
        {c.dueDate && !c.completedAt && <p className="text-sm">Hạn {formatDate(c.dueDate)}</p>}
      </div>
      <section aria-labelledby="bai-hoc" className="space-y-2">
        <h2 id="bai-hoc" className="text-base font-semibold">Bài học ({c.lessonsDone}/{c.lessonsTotal})</h2>
        <ol className="space-y-2">
          {c.lessons.map((l) => {
            const body = <><span className="min-w-0"><span className="block font-medium">{l.seq}. {l.title}</span><span className="block text-sm text-muted-foreground">{TYPE[l.contentType]}{l.state === "done" ? " · Đã học" : l.state === "locked" ? " · Học xong bài trước để mở" : ""}</span></span>
              {l.state === "done" ? <CircleCheck aria-hidden className="size-5 shrink-0 text-status-on-time-mark" /> : l.state === "locked" ? <Lock aria-hidden className="size-5 shrink-0 text-muted-foreground" /> : <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />}</>;
            const cls = "surface-frame flex min-h-12 items-center justify-between gap-3 p-3";
            return (
              <li key={l.id}>
                {/* prefetch tắt: mở trang bài là mốc tính thời gian đọc */}
                {l.state === "locked" ? <div className={cls}>{body}</div> : <Link prefetch={false} href={`/m/hoc-tap/${c.enrollmentId}/bai/${l.id}`} className={`${cls} hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}>{body}</Link>}
              </li>
            );
          })}
        </ol>
      </section>
      {q && (
        <section aria-labelledby="bai-kiem-tra" className="surface-frame space-y-3 p-4">
          <h2 id="bai-kiem-tra" className="text-base font-semibold">{q.title}</h2>
          <p>{q.questions} câu · Đạt từ {q.passScore} điểm{q.timeLimitMin ? ` · ${q.timeLimitMin} phút` : ""}</p>
          {c.status !== "passed" && <p className="text-sm text-muted-foreground">Đã làm {q.used}/{q.maxAttempts} lượt</p>}
          {q.lastAttempt && <p>Lần gần nhất: {q.lastAttempt.score} điểm, {q.lastAttempt.passed ? "đạt" : q.lastAttempt.late ? "nộp quá giờ" : "chưa đạt"}</p>}
          {q.state === "locked" && <p className="text-muted-foreground">Học xong các bài để mở bài kiểm tra.</p>}
          {(q.state === "ready" || q.state === "in_progress") && <StartQuiz enrollmentId={c.enrollmentId} label={q.state === "in_progress" ? "Làm tiếp" : q.used > 0 ? "Làm lại" : "Bắt đầu làm bài"} />}
          {q.state === "exhausted" && <p>Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa.</p>}
        </section>
      )}
    </>
  );
}
