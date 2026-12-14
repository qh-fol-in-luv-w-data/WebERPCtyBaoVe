import { formatDate } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import { assignTrainingSchema, lessonSchema, pathCourseSchema, quizQuestionSchema, quizSettingsSchema, trainingCourseSchema, trainingPathSchema } from "@/lib/domain/training-schema";
import type { AuditEntry, CourseCategory, CourseStatus, EnrollmentStatus, ID, ISODate, Lesson, Quiz, TrainingCourse, TrainingPath, TrainingTarget } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { employeesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface PathRow { id: ID; name: string; target: TrainingTarget; courses: number; learners: number; active: boolean }
export interface PathDetail { id: ID; name: string; description: string; target: TrainingTarget; courses: { courseId: ID; seq: number; code: string; name: string; status: CourseStatus; required: boolean }[]; courseOptions: Option[]; activity: AuditEntry[]; userNames: Record<ID, string>; canManage: boolean }
export interface CourseRow { id: ID; code: string; name: string; category: CourseCategory; status: CourseStatus; lessons: number; questions: number; learners: number; passed: number }
export interface LearnerRow { id: ID; employeeId: ID; employeeCode: string; employeeName: string; siteName: string; courseId: ID; courseName: string; status: EnrollmentStatus; overdue: boolean; dueDate: ISODate | null; completedAt: ISODate | null; bestScore: number | null; attempts: number; source: "app" | "offline" }
export interface CourseDetail { course: TrainingCourse; status: CourseStatus; lessons: Lesson[]; quiz: Quiz | null; learners: LearnerRow[]; paths: { id: ID; name: string }[]; activity: AuditEntry[]; userNames: Record<ID, string>; canManage: boolean }
export interface Option { value: string; label: string }

const invalid = (error: Parameters<typeof fieldErrorsOf>[0]) => ({ ok: false as const, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(error) });
const userNames = (db: Db) => Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));
const isOpen = (s: EnrollmentStatus) => s === "assigned" || s === "in_progress";
const lessonsOf = (db: Db, courseId: ID) => db.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.seq - b.seq);
const quizOf = (db: Db, courseId: ID) => db.quizzes.find((q) => q.courseId === courseId) ?? null;

function findCourse(ctx: Ctx, id: ID): TrainingCourse {
  const c = ctx.db.trainingCourses.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy khóa học.");
  return c;
}
function findPath(ctx: Ctx, id: ID): TrainingPath {
  const p = ctx.db.trainingPaths.find((x) => x.id === id);
  if (!p) throw new NotFoundError("Không tìm thấy lộ trình.");
  return p;
}
function log(ctx: Ctx, entityType: "training_course" | "training_path", entityId: ID, action: string, summary: string, after: unknown, before: unknown = null): void {
  recordAudit(ctx.db, { userId: ctx.user.id, action, entityType, entityId, summary, before, after });
}

/** Sửa nội dung khóa đã phát hành: tăng phiên bản tại chỗ (Q15) */
function bump(c: TrainingCourse): void {
  if (c.status === "published") c.version += 1;
}

// ===== Lộ trình =====
export function listPaths(ctx: Ctx): PathRow[] {
  requirePerm(ctx, "training.read");
  const inScope = new Set(employeesInScope(ctx.db, ctx.scope).map((e) => e.id));
  return ctx.db.trainingPaths.map((p) => ({
    id: p.id, name: p.name, target: p.target, active: p.active, courses: p.courses.length,
    learners: new Set(ctx.db.enrollments.filter((e) => e.pathId === p.id && inScope.has(e.employeeId)).map((e) => e.employeeId)).size,
  }));
}

export function getPath(ctx: Ctx, id: ID): PathDetail {
  requirePerm(ctx, "training.read");
  const p = findPath(ctx, id);
  const { db } = ctx;
  return {
    id, name: p.name, description: p.description, target: p.target,
    courses: [...p.courses].sort((a, b) => a.seq - b.seq).map((x) => { const c = findCourse(ctx, x.courseId); return { ...x, code: c.code, name: c.name, status: c.status }; }),
    courseOptions: db.trainingCourses.filter((c) => c.status === "published" && !p.courses.some((x) => x.courseId === c.id)).map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` })),
    activity: auditFor(db, "training_path", id), userNames: userNames(db), canManage: can(ctx.user, "training.manage"),
  };
}

export function createPath(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "training.manage");
  const parsed = trainingPathSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const id = nextId("lt");
  ctx.db.trainingPaths.push({ id, ...parsed.data, active: true, courses: [] });
  log(ctx, "training_path", id, "training_path.create", `Tạo lộ trình ${parsed.data.name}`, parsed.data);
  return { ok: true, data: { id } };
}

export function addPathCourse(ctx: Ctx, pathId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const p = findPath(ctx, pathId);
  const parsed = pathCourseSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const course = ctx.db.trainingCourses.find((c) => c.id === parsed.data.courseId);
  const message = !course ? "Chọn khóa học" : p.courses.some((c) => c.courseId === course.id) ? "Khóa này đã có trong lộ trình" : course.status !== "published" ? "Khóa này chưa phát hành" : null;
  if (message) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { courseId: message } };
  p.courses.push({ courseId: course!.id, seq: p.courses.length + 1, required: parsed.data.required });
  log(ctx, "training_path", pathId, "training_path.add_course", `Thêm khóa ${course!.name}`, parsed.data);
  return { ok: true, data: undefined };
}

// ===== Giao khóa =====
export function learnerOptions(ctx: Ctx): Option[] {
  requirePerm(ctx, "training.manage");
  return employeesInScope(ctx.db, ctx.scope).filter((e) => e.status !== "terminated").map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` })).sort((a, b) => a.label.localeCompare(b.label, "vi"));
}

function assign(ctx: Ctx, courses: ID[], pathId: ID | null, skipPassed: boolean, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  const parsed = assignTrainingSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const today = toVnDate(ctx.now);
  if (parsed.data.dueDate < today) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { dueDate: `Hạn không được trước hôm nay (${formatDate(today)})` } };
  const allowed = new Set(learnerOptions(ctx).map((o) => o.value));
  const ids = [...new Set(parsed.data.employeeIds)];
  if (ids.some((id) => !allowed.has(id))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeIds: "Có nhân viên không thuộc phạm vi của bạn hoặc đã nghỉ việc" } };
  let assigned = 0;
  for (const employeeId of ids) for (const courseId of courses) {
    const mine = ctx.db.enrollments.filter((e) => e.employeeId === employeeId && e.courseId === courseId);
    if (mine.some((e) => isOpen(e.status) || (skipPassed && e.passed))) continue;
    ctx.db.enrollments.push({ id: nextId("en"), employeeId, courseId, pathId, source: "app", assignedAt: toIsoVn(ctx.now), assignedBy: ctx.user.id, dueDate: parsed.data.dueDate, completedAt: null, bestScore: null, passed: false, status: "assigned" });
    assigned++;
  }
  return { ok: true, data: { assigned, skipped: ids.length * courses.length - assigned } };
}

/** Giao một khóa. Người đang học khóa này được bỏ qua; người đã đạt vẫn giao lại được (huấn luyện định kỳ). */
export function assignCourse(ctx: Ctx, courseId: ID, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  if (course.status !== "published") return { ok: false, error: "Chỉ giao được khóa đã phát hành." };
  const res = assign(ctx, [courseId], null, false, raw);
  if (res.ok) log(ctx, "training_course", courseId, "course.assign", `Giao khóa cho ${res.data.assigned} người`, raw);
  return res;
}

/** Giao cả lộ trình. Lộ trình nhân viên mới bỏ qua khóa đã đạt; lộ trình khác giao lại. */
export function assignPath(ctx: Ctx, pathId: ID, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  requirePerm(ctx, "training.manage");
  const p = findPath(ctx, pathId);
  const courses = p.courses.map((c) => c.courseId).filter((id) => findCourse(ctx, id).status === "published");
  if (courses.length === 0) return { ok: false, error: "Lộ trình chưa có khóa nào đã phát hành." };
  const res = assign(ctx, courses, pathId, p.target === "new_hire", raw);
  if (res.ok) log(ctx, "training_path", pathId, "training_path.assign", `Giao lộ trình: ${res.data.assigned} lượt học`, raw);
  return res;
}

// ===== Khóa học =====
export function listLearners(ctx: Ctx, filter: { courseId?: ID }): LearnerRow[] {
  requirePerm(ctx, "training.read");
  const { db } = ctx;
  const employees = new Map(employeesInScope(db, ctx.scope).map((e) => [e.id, e]));
  const courses = new Map(db.trainingCourses.map((c) => [c.id, c]));
  const siteOf = new Map(db.assignments.filter((a) => a.endDate === null).map((a) => [a.employeeId, db.sites.find((s) => s.id === a.siteId)?.name ?? ""]));
  const today = toVnDate(ctx.now);
  return db.enrollments.filter((e) => employees.has(e.employeeId) && (!filter.courseId || e.courseId === filter.courseId)).map((e) => {
    const emp = employees.get(e.employeeId)!;
    return {
      id: e.id, employeeId: emp.id, employeeCode: emp.code, employeeName: emp.fullName, siteName: siteOf.get(emp.id) ?? "Chưa phân công", courseId: e.courseId, courseName: courses.get(e.courseId)!.name,
      status: e.status, overdue: isOpen(e.status) && e.dueDate !== null && e.dueDate < today, dueDate: e.dueDate, completedAt: e.completedAt, bestScore: e.bestScore,
      attempts: db.quizAttempts.filter((a) => a.enrollmentId === e.id && a.submittedAt !== null).length, source: e.source,
    };
  }).sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || a.employeeCode.localeCompare(b.employeeCode));
}

export function listCourses(ctx: Ctx): CourseRow[] {
  requirePerm(ctx, "training.read");
  const learners = listLearners(ctx, {});
  return ctx.db.trainingCourses.map((c) => {
    const mine = learners.filter((l) => l.courseId === c.id);
    return { id: c.id, code: c.code, name: c.name, category: c.category, status: c.status, lessons: lessonsOf(ctx.db, c.id).length, questions: quizOf(ctx.db, c.id)?.questions.length ?? 0, learners: mine.length, passed: mine.filter((l) => l.status === "passed").length };
  });
}

export function getCourse(ctx: Ctx, id: ID): CourseDetail {
  requirePerm(ctx, "training.read");
  const course = findCourse(ctx, id);
  const { db } = ctx;
  return {
    course, status: course.status, lessons: lessonsOf(db, id), quiz: quizOf(db, id), learners: listLearners(ctx, { courseId: id }), paths: db.trainingPaths.filter((p) => p.courses.some((c) => c.courseId === id)).map((p) => ({ id: p.id, name: p.name })),
    activity: auditFor(db, "training_course", id), userNames: userNames(db), canManage: can(ctx.user, "training.manage"),
  };
}

export function createCourse(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "training.manage");
  const parsed = trainingCourseSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (ctx.db.trainingCourses.some((c) => c.code === parsed.data.code)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã khóa đã có" } };
  const id = nextId("kh");
  ctx.db.trainingCourses.push({ id, ...parsed.data, version: 1, status: "draft", familyId: id, supersededById: null });
  log(ctx, "training_course", id, "course.create", `Tạo khóa ${parsed.data.name}`, parsed.data);
  return { ok: true, data: { id } };
}

export function publishCourse(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, id);
  if (c.status !== "draft") return { ok: false, error: "Khóa đã phát hành trước đó." };
  if (lessonsOf(ctx.db, id).length === 0) return { ok: false, error: "Thêm ít nhất 1 bài học trước khi phát hành." };
  if (quizOf(ctx.db, id)?.questions.length === 0) return { ok: false, error: "Bài kiểm tra chưa có câu hỏi nào." };
  c.status = "published";
  log(ctx, "training_course", id, "course.publish", "Phát hành khóa học", { status: "published" }, { status: "draft" });
  return { ok: true, data: undefined };
}

export function addLesson(ctx: Ctx, courseId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { fileName, body, ...rest } = parsed.data;
  const hasFile = rest.contentType === "pdf" || rest.contentType === "video";
  ctx.db.lessons.push({ id: nextId("ls"), courseId, seq: lessonsOf(ctx.db, courseId).length + 1, ...rest, body: body || null, file: hasFile ? { name: fileName, sizeKb: 1024 } : null, imageUrl: null });
  bump(course);
  log(ctx, "training_course", courseId, "course.add_lesson", `Thêm bài ${rest.title}`, rest);
  return { ok: true, data: undefined };
}

export function removeLesson(ctx: Ctx, courseId: ID, lessonId: ID): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const lessons = lessonsOf(ctx.db, courseId);
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) throw new NotFoundError("Không tìm thấy bài học.");
  if (c.status === "published" && lessons.length === 1) return { ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 bài học." };
  ctx.db.lessons.splice(ctx.db.lessons.indexOf(lesson), 1);
  ctx.db.lessonProgress = ctx.db.lessonProgress.filter((p) => p.lessonId !== lessonId);
  lessonsOf(ctx.db, courseId).forEach((l, i) => { l.seq = i + 1; });
  bump(c);
  log(ctx, "training_course", courseId, "course.remove_lesson", `Xóa bài ${lesson.title}`, null, { lessonId });
  return { ok: true, data: undefined };
}

/** Có lượt đang làm còn trong giờ thì không đổi đề (lượt quá giờ từ lâu không chặn) */
function attemptRunning(ctx: Ctx, quiz: Quiz): boolean {
  const limitMs = (quiz.timeLimitMin ?? 180) * 60_000;
  return ctx.db.quizAttempts.some((a) => a.quizId === quiz.id && a.submittedAt === null && Date.parse(a.startedAt) + limitMs > ctx.now.getTime());
}
const BUSY = { ok: false as const, error: "Có người đang làm bài này. Thử lại sau khi họ nộp." };

export function updateQuizSettings(ctx: Ctx, courseId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const parsed = quizSettingsSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const quiz = quizOf(ctx.db, courseId);
  if (quiz && attemptRunning(ctx, quiz)) return BUSY;
  const before = quiz && { passScore: quiz.passScore, maxAttempts: quiz.maxAttempts, timeLimitMin: quiz.timeLimitMin, shuffleQuestions: quiz.shuffleQuestions };
  if (quiz) Object.assign(quiz, parsed.data);
  else ctx.db.quizzes.push({ id: nextId("qz"), courseId, quizType: "test", questions: [], ...parsed.data });
  bump(c);
  log(ctx, "training_course", courseId, "course.quiz_settings", `${quiz ? "Sửa" : "Tạo"} bài kiểm tra khóa ${c.name}`, parsed.data, before);
  return { ok: true, data: undefined };
}

export function addQuestion(ctx: Ctx, courseId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const quiz = quizOf(ctx.db, courseId);
  if (!quiz) return { ok: false, error: "Tạo bài kiểm tra trước khi thêm câu hỏi." };
  const parsed = quizQuestionSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (attemptRunning(ctx, quiz)) return BUSY;
  const { options, ...rest } = parsed.data;
  quiz.questions.push({ id: nextId("qq"), seq: quiz.questions.length + 1, ...rest, options: options.map((o, i) => ({ id: nextId("qo"), seq: i + 1, ...o })) });
  bump(course);
  log(ctx, "training_course", courseId, "course.add_question", "Thêm câu hỏi", { content: rest.content });
  return { ok: true, data: undefined };
}

export function removeQuestion(ctx: Ctx, courseId: ID, questionId: ID): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const quiz = quizOf(ctx.db, courseId);
  const q = quiz?.questions.find((x) => x.id === questionId);
  if (!quiz || !q) throw new NotFoundError("Không tìm thấy câu hỏi.");
  if (attemptRunning(ctx, quiz)) return BUSY;
  if (c.status === "published" && quiz.questions.length === 1) return { ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 câu hỏi." };
  quiz.questions = quiz.questions.filter((x) => x.id !== questionId).map((x, i) => ({ ...x, seq: i + 1 }));
  bump(c);
  log(ctx, "training_course", courseId, "course.remove_question", "Xóa câu hỏi", null, { content: q.content });
  return { ok: true, data: undefined };
}
