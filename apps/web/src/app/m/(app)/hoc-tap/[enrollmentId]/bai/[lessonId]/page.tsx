import Link from "next/link";
import { FileText, Play } from "lucide-react";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { openLesson } from "@/lib/data/training-learn";
import { formatNumber } from "@/lib/domain/format";
import { CompleteLesson } from "./complete-lesson";

export const metadata = { title: "Bài học" };

const duration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default async function LessonPage({ params }: { params: Promise<{ enrollmentId: string; lessonId: string }> }) {
  const p = await params;
  const enrollmentId = decodeURIComponent(p.enrollmentId);
  const ctx = await getCtx("training.learn");
  const { lesson, done, readyAt, courseName } = guardPage(() => openLesson(ctx, enrollmentId, decodeURIComponent(p.lessonId)));
  return (
    <>
      <div className="space-y-1">
        <Link href={`/m/hoc-tap/${enrollmentId}`} className="inline-flex min-h-12 items-center text-accent-foreground underline">{courseName}</Link>
        <h1 className="text-xl font-bold">{lesson.title}</h1>
      </div>
      <article className="space-y-4">
        {/* Khung giữ chỗ: bản demo không lưu tệp (NFR-10 hoãn) */}
        {lesson.contentType === "video" && lesson.file && (
          <div className="grid aspect-video place-items-center rounded-md bg-muted text-center"><div className="space-y-1 p-4"><Play aria-hidden className="mx-auto size-10 text-muted-foreground" /><p className="font-medium">{lesson.file.name}</p><p className="text-sm text-muted-foreground">{lesson.file.durationSec ? `${duration(lesson.file.durationSec)} · ` : ""}Bản demo không phát video.</p></div></div>
        )}
        {lesson.contentType === "pdf" && lesson.file && (
          <div className="surface-frame flex items-center gap-3 p-4"><FileText aria-hidden className="size-8 shrink-0 text-muted-foreground" /><div><p className="font-medium break-all">{lesson.file.name}</p><p className="text-sm text-muted-foreground">{formatNumber(lesson.file.sizeKb)} KB · Bản demo không lưu tệp.</p></div></div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh giả dạng data URL */}
        {lesson.imageUrl && <img src={lesson.imageUrl} alt={lesson.title} className="w-full rounded-md border" />}
        {lesson.body && <p className="leading-relaxed whitespace-pre-line">{lesson.body}</p>}
      </article>
      {done ? <p className="surface-frame p-4">Bạn đã học xong bài này.</p>
        : <CompleteLesson enrollmentId={enrollmentId} lessonId={lesson.id} waitSeconds={Math.max(0, Math.ceil((Date.parse(readyAt) - ctx.now.getTime()) / 1000))} />}
    </>
  );
}
