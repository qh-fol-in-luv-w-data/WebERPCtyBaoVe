import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ENROLLMENT_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { myCourses, type MyCourseRow } from "@/lib/data/training-learn";
import { formatDate } from "@/lib/domain/format";

export const metadata = { title: "Học tập" };

function CourseList({ rows }: { rows: MyCourseRow[] }) {
  return (
    <ul className="space-y-2">
      {rows.map((c) => (
        <li key={c.enrollmentId} data-testid="khoa-hoc">
          <Link href={`/m/hoc-tap/${c.enrollmentId}`} className="surface-frame flex min-h-12 items-center justify-between gap-3 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <span className="min-w-0 space-y-1">
              <span className="block font-medium">{c.courseName}</span>
              <span className="flex flex-wrap gap-x-3">{c.overdue && <StatusChip size="lg" {...OVERDUE_META} />}<StatusChip size="lg" {...ENROLLMENT_STATUS_META[c.status]} detail={c.bestScore === null ? undefined : `${c.bestScore} điểm`} /></span>
              <span className="block text-sm text-muted-foreground">{c.completedAt ? `Xong ngày ${formatDate(c.completedAt)}` : `Đã học ${c.lessonsDone}/${c.lessonsTotal} bài${c.dueDate ? ` · Hạn ${formatDate(c.dueDate)}` : ""}`}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function LearningPage() {
  const ctx = await getCtx("training.learn");
  const rows = guardPage(() => myCourses(ctx));
  const todo = rows.filter((r) => r.status === "assigned" || r.status === "in_progress");
  const done = rows.filter((r) => !todo.includes(r));
  return (
    <>
      <h1 className="text-xl font-bold">Học tập</h1>
      <section aria-labelledby="can-hoc" className="space-y-2">
        <h2 id="can-hoc" className="text-base font-semibold">Cần học ({todo.length})</h2>
        {todo.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Bạn đã học xong các khóa được giao.</p> : <CourseList rows={todo} />}
      </section>
      {done.length > 0 && <section aria-labelledby="da-xong" className="space-y-2"><h2 id="da-xong" className="text-base font-semibold">Đã xong ({done.length})</h2><CourseList rows={done} /></section>}
    </>
  );
}
