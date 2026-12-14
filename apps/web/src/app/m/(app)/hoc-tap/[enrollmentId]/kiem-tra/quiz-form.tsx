"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AttemptResult, QuizPaper } from "@/lib/data/training-learn";
import type { AttemptAnswers } from "@/lib/domain/training-learn-schema";
import { cn } from "@/lib/utils";
import { submitAttemptAction } from "../../actions";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function QuizForm({ enrollmentId, paper, secondsLeft }: { enrollmentId: string; paper: QuizPaper; secondsLeft: number | null }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<AttemptAnswers>(() => Object.fromEntries(paper.questions.map((q) => [q.id, []])));
  const [left, setLeft] = useState(secondsLeft);
  const [warned, setWarned] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [pending, start] = useTransition();
  const sent = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const empty = paper.questions.filter((q) => answers[q.id]!.length === 0).length;

  const send = useCallback((a: AttemptAnswers) => {
    if (sent.current) return;
    sent.current = true;
    start(async () => {
      const res = await submitAttemptAction(paper.attemptId, a);
      if (!res.ok) { sent.current = false; toast.error(res.error); return; }
      setResult(res.data);
      window.scrollTo({ top: 0 });
    });
  }, [paper.attemptId]);

  const running = left !== null && left > 0 && !result;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => (s === null ? null : Math.max(0, s - 1))), 1000);
    return () => clearInterval(t);
  }, [running]);
  // Hết giờ: tự nộp các câu đã chọn
  useEffect(() => { if (left === 0 && !result) send(answers); }, [left, result, answers, send]);
  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  if (result) {
    const Icon = result.passed ? CircleCheck : CircleX;
    return (
      <section aria-labelledby="ket-qua" data-testid="ket-qua" className="space-y-4 py-6 text-center">
        <Icon aria-hidden className={cn("mx-auto size-12", result.passed ? "text-status-on-time-mark" : "text-status-missed-mark")} />
        <h1 id="ket-qua" ref={heading} tabIndex={-1} className="text-xl font-bold focus-visible:outline-none">{result.passed ? "Đạt" : "Chưa đạt"}</h1>
        <p>{result.score} điểm · đúng {result.correct}/{result.total} câu</p>
        {result.late && <p>Nộp sau khi hết giờ nên bài tính 0 điểm.</p>}
        {result.passed ? <p className="text-muted-foreground">Kết quả đã ghi vào hồ sơ của bạn.</p> : <p>{result.attemptsLeft > 0 ? `Còn ${result.attemptsLeft} lượt làm bài.` : "Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa."}</p>}
        <Button asChild className="h-14 w-full text-base"><Link href={`/m/hoc-tap/${enrollmentId}`} onClick={() => router.refresh()}>Về khóa học</Link></Button>
      </section>
    );
  }

  const pick = (id: string, option: string, multiple: boolean) => {
    setWarned(false);
    setAnswers((p) => ({ ...p, [id]: !multiple ? [option] : p[id]!.includes(option) ? p[id]!.filter((x) => x !== option) : [...p[id]!, option] }));
  };
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (empty > 0 && !warned) { setWarned(true); return; } send(answers); }}>
      <div className="surface-frame sticky top-0 z-10 flex items-center justify-between gap-3 p-4">
        <div><h1 className="text-xl font-bold">{paper.title}</h1><p className="text-sm text-muted-foreground">Lượt {paper.attemptNo}/{paper.maxAttempts} · Đạt từ {paper.passScore} điểm</p></div>
        {left !== null && <p role="timer" aria-label="Thời gian còn lại" className={cn("text-lg font-bold tabular-nums", left <= 60 && "text-destructive")}>{mmss(left)}</p>}
      </div>
      {paper.questions.map((q, i) => {
        const multiple = q.questionType === "multi" || q.questionType === "checklist";
        return (
          <fieldset key={q.id} data-testid="cau-hoi" className="space-y-2">
            <legend className="mb-2 font-medium">Câu {i + 1}. {q.content}{multiple && <span className="block text-sm font-normal text-muted-foreground">{q.questionType === "checklist" ? "Tích mọi việc phải làm." : "Chọn mọi đáp án đúng."}</span>}</legend>
            {q.options.map((o) => (
              <label key={o.id} className="flex min-h-12 items-center gap-3 rounded-md border border-input px-3 py-2 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring">
                <input type={multiple ? "checkbox" : "radio"} name={q.id} className="size-5 shrink-0 accent-primary" checked={answers[q.id]!.includes(o.id)} onChange={() => pick(q.id, o.id, multiple)} />{o.content}
              </label>
            ))}
          </fieldset>
        );
      })}
      <div className="space-y-2">
        <p role="status" className="text-base text-warning-fg">{warned && empty > 0 ? `Còn ${empty} câu chưa trả lời. Bấm Nộp bài lần nữa để nộp.` : ""}</p>
        <Button type="submit" disabled={pending} className="h-14 w-full text-base">{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Nộp bài</Button>
      </div>
    </form>
  );
}
