import type { AttemptAnswers } from "./training-learn-schema";
import type { CourseEnrollment, ID, ISODateTime, QuestionType, Quiz, QuizAnswer, QuizQuestion } from "./types";

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = { single: "Một đáp án", multi: "Nhiều đáp án", true_false: "Đúng / Sai", checklist: "Checklist" };
/** Server nhận bài trễ tối đa chừng này sau hạn (mạng chậm) */
export const SUBMIT_GRACE_MS = 60_000;

/** Đúng/sai cả câu, không có điểm từng phần (Q8) */
export function gradeQuestion(q: QuizQuestion, selected: ID[]): QuizAnswer {
  const chosen = q.options.filter((o) => selected.includes(o.id));
  const missing = q.options.some((o) => o.isCorrect && !chosen.includes(o));
  const extra = chosen.some((o) => !o.isCorrect);
  const isCorrect = chosen.length > 0 && !missing && (q.questionType === "checklist" || !extra);
  return { questionId: q.id, selectedOptionIds: chosen.map((o) => o.id), isCorrect, pointsAwarded: isCorrect ? q.points : 0 };
}

export function gradeAttempt(quiz: Quiz, answers: AttemptAnswers): { answers: QuizAnswer[]; score: number; passed: boolean } {
  const graded = quiz.questions.map((q) => gradeQuestion(q, answers[q.id] ?? []));
  const total = quiz.questions.reduce((n, q) => n + q.points, 0);
  const score = total === 0 ? 0 : Math.round((100 * graded.reduce((n, a) => n + a.pointsAwarded, 0)) / total);
  return { answers: graded, score, passed: total > 0 && score >= quiz.passScore };
}

/** Hoán vị Fisher–Yates với bộ sinh số mulberry32 gieo từ `key`: cùng lượt làm luôn ra cùng thứ tự */
export function questionOrder(quiz: Pick<Quiz, "questions" | "shuffleQuestions">, key: string): ID[] {
  const ids = [...quiz.questions].sort((a, b) => a.seq - b.seq).map((q) => q.id);
  if (!quiz.shuffleQuestions) return ids;
  let s = 2166136261;
  for (const c of key) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [ids[i], ids[j]] = [ids[j]!, ids[i]!]; }
  return ids;
}

export function attemptDeadline(quiz: Pick<Quiz, "timeLimitMin">, startedAt: ISODateTime): Date | null {
  return quiz.timeLimitMin === null ? null : new Date(Date.parse(startedAt) + quiz.timeLimitMin * 60_000);
}

export function isLate(quiz: Pick<Quiz, "timeLimitMin">, startedAt: ISODateTime, now: Date): boolean {
  const deadline = attemptDeadline(quiz, startedAt);
  return deadline !== null && now.getTime() > deadline.getTime() + SUBMIT_GRACE_MS;
}

export function canStartAttempt(quiz: Pick<Quiz, "maxAttempts">, enrollment: Pick<CourseEnrollment, "passed">, submittedAttempts: number): boolean {
  return !enrollment.passed && submittedAttempts < quiz.maxAttempts;
}
