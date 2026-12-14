import { attemptDeadline, canStartAttempt, gradeAttempt, isLate, questionOrder } from "@/lib/domain/quiz";
import { submitAttemptSchema } from "@/lib/domain/training-learn-schema";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { CourseEnrollment, EnrollmentStatus, ID, ISODate, ISODateTime, Lesson, LessonType, Quiz, QuizAttempt, QuestionType } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { guardSiteId } from "./guard";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { INVALID_MESSAGE } from "./validation";

export interface MyCourseRow { enrollmentId: ID; courseName: string; status: EnrollmentStatus; dueDate: ISODate | null; overdue: boolean; lessonsDone: number; lessonsTotal: number; bestScore: number | null; completedAt: ISODate | null }
export interface MyCourse extends MyCourseRow {
  description: string; lessons: { id: ID; seq: number; title: string; contentType: LessonType; state: "done" | "open" | "locked" }[];
  quiz: { title: string; questions: number; passScore: number; maxAttempts: number; timeLimitMin: number | null; used: number; state: "locked" | "ready" | "in_progress" | "passed" | "exhausted"; lastAttempt: { score: number; passed: boolean; late: boolean } | null } | null;
}
export interface QuizPaper {
  attemptId: ID; attemptNo: number; maxAttempts: number; title: string; passScore: number; deadline: ISODateTime | null;
  questions: { id: ID; content: string; questionType: QuestionType; options: { id: ID; content: string }[] }[];
}
export interface AttemptResult { score: number; passed: boolean; late: boolean; attemptsLeft: number; correct: number; total: number }

const lessonsOf = (db: Db, courseId: ID) => db.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.seq - b.seq);
const quizOf = (db: Db, courseId: ID): Quiz | null => db.quizzes.find((q) => q.courseId === courseId && q.questions.length > 0) ?? null;
const isOpen = (e: CourseEnrollment) => e.status === "assigned" || e.status === "in_progress";
const submittedOf = (db: Db, e: CourseEnrollment) => db.quizAttempts.filter((a) => a.enrollmentId === e.id && a.submittedAt !== null);
const currentOf = (db: Db, e: CourseEnrollment) => db.quizAttempts.find((a) => a.enrollmentId === e.id && a.submittedAt === null) ?? null;
function doneLessons(db: Db, e: CourseEnrollment): Set<ID> {
  // Khóa đã kết thúc (kể cả kết quả học tại lớp) coi như đã học hết bài
  if (!isOpen(e)) return new Set(lessonsOf(db, e.courseId).map((l) => l.id));
  return new Set(db.lessonProgress.filter((p) => p.enrollmentId === e.id && p.completedAt !== null).map((p) => p.lessonId));
}

/** Ghi danh của chính người đang đăng nhập trên app */
function myEnrollment(ctx: Ctx, id: ID): CourseEnrollment {
  requirePerm(ctx, "training.learn");
  guardSiteId(ctx);
  const e = ctx.db.enrollments.find((x) => x.id === id);
  if (!e) throw new NotFoundError("Không tìm thấy khóa học.");
  if (e.employeeId !== ctx.user.employeeId) throw new ForbiddenError();
  return e;
}

function toRow(ctx: Ctx, e: CourseEnrollment): MyCourseRow {
  const { db } = ctx;
  const lessons = lessonsOf(db, e.courseId);
  const done = doneLessons(db, e);
  return {
    enrollmentId: e.id, courseName: db.trainingCourses.find((c) => c.id === e.courseId)!.name, status: e.status, dueDate: e.dueDate, overdue: isOpen(e) && e.dueDate !== null && e.dueDate < toVnDate(ctx.now),
    lessonsDone: lessons.filter((l) => done.has(l.id)).length, lessonsTotal: lessons.length, bestScore: e.bestScore, completedAt: e.completedAt,
  };
}

/** Khóa còn phải học trước (hạn gần nhất đầu), rồi khóa đã xong (mới nhất đầu) */
export function myCourses(ctx: Ctx): MyCourseRow[] {
  requirePerm(ctx, "training.learn");
  guardSiteId(ctx);
  const mine = ctx.db.enrollments.filter((e) => e.employeeId === ctx.user.employeeId && (!isOpen(e) || ctx.db.trainingCourses.find((c) => c.id === e.courseId)?.status === "published"));
  return [
    ...mine.filter(isOpen).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.id.localeCompare(b.id)),
    ...mine.filter((e) => !isOpen(e)).sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.id.localeCompare(b.id)),
  ].map((e) => toRow(ctx, e));
}

export function myCourse(ctx: Ctx, enrollmentId: ID): MyCourse {
  const e = myEnrollment(ctx, enrollmentId);
  const { db } = ctx;
  const row = toRow(ctx, e);
  const done = doneLessons(db, e);
  const lessons = lessonsOf(db, e.courseId);
  const firstOpen = lessons.find((l) => !done.has(l.id))?.id;
  const quiz = quizOf(db, e.courseId);
  const submitted = submittedOf(db, e);
  const last = submitted.at(-1);
  return {
    ...row, description: db.trainingCourses.find((c) => c.id === e.courseId)!.description,
    lessons: lessons.map((l) => ({ id: l.id, seq: l.seq, title: l.title, contentType: l.contentType, state: done.has(l.id) ? "done" as const : l.id === firstOpen ? "open" as const : "locked" as const })),
    quiz: quiz && {
      title: quiz.title, questions: quiz.questions.length, passScore: quiz.passScore, maxAttempts: quiz.maxAttempts, timeLimitMin: quiz.timeLimitMin, used: submitted.length,
      state: e.status === "passed" ? "passed" : e.status === "failed" || !canStartAttempt(quiz, e, submitted.length) ? "exhausted" : row.lessonsDone < row.lessonsTotal ? "locked" : currentOf(db, e) ? "in_progress" : "ready",
      lastAttempt: last ? { score: last.score!, passed: last.passed!, late: last.late } : null,
    },
  };
}

/** Mở bài: ghi thời điểm mở lần đầu (mốc tính thời gian đọc). Bài còn khóa coi như không tồn tại. */
export function openLesson(ctx: Ctx, enrollmentId: ID, lessonId: ID): { lesson: Lesson; done: boolean; readyAt: ISODateTime; courseName: string } {
  const e = myEnrollment(ctx, enrollmentId);
  const state = myCourse(ctx, enrollmentId).lessons.find((l) => l.id === lessonId)?.state;
  if (!state || state === "locked") throw new NotFoundError("Không tìm thấy bài học.");
  const lesson = ctx.db.lessons.find((l) => l.id === lessonId)!;
  let p = ctx.db.lessonProgress.find((x) => x.enrollmentId === e.id && x.lessonId === lessonId);
  if (!p && isOpen(e)) { p = { enrollmentId: e.id, lessonId, openedAt: toIsoVn(ctx.now), completedAt: null }; ctx.db.lessonProgress.push(p); }
  const openedMs = p ? Date.parse(p.openedAt) : ctx.now.getTime();
  return { lesson, done: state === "done", readyAt: toIsoVn(new Date(openedMs + lesson.minReadSeconds * 1000)), courseName: ctx.db.trainingCourses.find((c) => c.id === e.courseId)!.name };
}

function finish(ctx: Ctx, e: CourseEnrollment, passed: boolean): void {
  const before = { status: e.status };
  Object.assign(e, { status: passed ? "passed" : "failed", passed, completedAt: toVnDate(ctx.now) });
  const course = ctx.db.trainingCourses.find((c) => c.id === e.courseId)!;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "course.complete", entityType: "enrollment", entityId: e.id, summary: `${passed ? "Đạt" : "Chưa đạt"} khóa ${course.name}${e.bestScore === null ? "" : ` (${e.bestScore} điểm)`}`, before, after: { status: e.status, bestScore: e.bestScore } });
}

export function completeLesson(ctx: Ctx, enrollmentId: ID, lessonId: ID): ActionResult<{ nextLessonId: ID | null }> {
  const e = myEnrollment(ctx, enrollmentId);
  const { db } = ctx;
  const lessons = lessonsOf(db, e.courseId);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) throw new NotFoundError("Không tìm thấy bài học.");
  const next = lessons[index + 1]?.id ?? null;
  if (doneLessons(db, e).has(lessonId)) return { ok: true, data: { nextLessonId: next } };
  const p = db.lessonProgress.find((x) => x.enrollmentId === e.id && x.lessonId === lessonId);
  if (!p) return { ok: false, error: "Mở bài trước khi hoàn thành." };
  const waitMs = Date.parse(p.openedAt) + lessons[index]!.minReadSeconds * 1000 - ctx.now.getTime();
  if (waitMs > 0) return { ok: false, error: `Đọc thêm ${Math.ceil(waitMs / 1000)} giây nữa rồi hoàn thành.` };
  p.completedAt = toIsoVn(ctx.now);
  e.status = "in_progress";
  recordAudit(db, { userId: ctx.user.id, action: "lesson.complete", entityType: "enrollment", entityId: e.id, summary: `Hoàn thành bài ${lessons[index]!.title}`, before: null, after: { lessonId } });
  if (!quizOf(db, e.courseId) && lessons.every((l) => doneLessons(db, e).has(l.id))) finish(ctx, e, true);
  return { ok: true, data: { nextLessonId: next } };
}

export function startAttempt(ctx: Ctx, enrollmentId: ID): ActionResult<{ id: ID }> {
  const e = myEnrollment(ctx, enrollmentId);
  const { db } = ctx;
  const quiz = quizOf(db, e.courseId);
  if (!quiz) throw new NotFoundError("Khóa này không có bài kiểm tra.");
  if (e.passed) return { ok: false, error: "Bạn đã đạt bài kiểm tra này." };
  const used = submittedOf(db, e).length;
  if (!isOpen(e) || !canStartAttempt(quiz, e, used)) return { ok: false, error: "Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa." };
  const done = doneLessons(db, e);
  if (lessonsOf(db, e.courseId).some((l) => !done.has(l.id))) return { ok: false, error: "Học xong các bài trước khi làm bài kiểm tra." };
  const current = currentOf(db, e);
  if (current) return { ok: true, data: { id: current.id } };
  const id = nextId("qa");
  db.quizAttempts.push({ id, enrollmentId: e.id, quizId: quiz.id, attemptNo: used + 1, questionOrder: questionOrder(quiz, id), startedAt: toIsoVn(ctx.now), submittedAt: null, score: null, passed: null, late: false, answers: [] });
  e.status = "in_progress";
  recordAudit(db, { userId: ctx.user.id, action: "quiz.start", entityType: "enrollment", entityId: e.id, summary: `Bắt đầu bài kiểm tra lượt ${used + 1}`, before: null, after: { attemptId: id } });
  return { ok: true, data: { id } };
}

/** Đề của lượt đang làm, không kèm đáp án. null = chưa bắt đầu. */
export function getAttempt(ctx: Ctx, enrollmentId: ID): QuizPaper | null {
  const e = myEnrollment(ctx, enrollmentId);
  const a = currentOf(ctx.db, e);
  const quiz = a && ctx.db.quizzes.find((q) => q.id === a.quizId);
  if (!a || !quiz) return null;
  const deadline = attemptDeadline(quiz, a.startedAt);
  return {
    attemptId: a.id, attemptNo: a.attemptNo, maxAttempts: quiz.maxAttempts, title: quiz.title, passScore: quiz.passScore, deadline: deadline && toIsoVn(deadline),
    questions: a.questionOrder.flatMap((id) => { const q = quiz.questions.find((x) => x.id === id); return q ? [{ id: q.id, content: q.content, questionType: q.questionType, options: q.options.map((o) => ({ id: o.id, content: o.content })) }] : []; }),
  };
}

export function submitAttempt(ctx: Ctx, attemptId: ID, raw: unknown): ActionResult<AttemptResult> {
  requirePerm(ctx, "training.learn");
  const { db } = ctx;
  const a: QuizAttempt | undefined = db.quizAttempts.find((x) => x.id === attemptId);
  if (!a) throw new NotFoundError("Không tìm thấy lượt làm bài.");
  const e = myEnrollment(ctx, a.enrollmentId);
  if (a.submittedAt) return { ok: false, error: "Bài này đã nộp." };
  const parsed = submitAttemptSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE };
  const quiz = db.quizzes.find((q) => q.id === a.quizId)!;
  const late = isLate(quiz, a.startedAt, ctx.now);
  const g = gradeAttempt(quiz, parsed.data.answers);
  const score = late ? 0 : g.score;
  const passed = !late && g.passed;
  Object.assign(a, { submittedAt: toIsoVn(ctx.now), score, passed, late, answers: g.answers });
  e.bestScore = Math.max(e.bestScore ?? 0, score);
  const used = submittedOf(db, e).length;
  recordAudit(db, { userId: ctx.user.id, action: "quiz.submit", entityType: "enrollment", entityId: e.id, summary: `Nộp bài kiểm tra lượt ${a.attemptNo}: ${score} điểm${late ? " (quá giờ)" : ""}`, before: null, after: { attemptId, score, passed, late } });
  if (passed || used >= quiz.maxAttempts) finish(ctx, e, passed);
  return { ok: true, data: { score, passed, late, attemptsLeft: Math.max(0, quiz.maxAttempts - used), correct: g.answers.filter((x) => x.isCorrect).length, total: quiz.questions.length } };
}
