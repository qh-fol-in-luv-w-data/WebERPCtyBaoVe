import { formatDate } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import { assignTrainingSchema, lessonSchema, pathCourseSchema, quizQuestionSchema, quizSettingsSchema, trainingCourseSchema, trainingPathSchema } from "@/lib/domain/training-schema";
import type { AuditEntry, CourseCategory, CourseStatus, EnrollmentStatus, ID, ISODate, Lesson, Quiz, QuizQuestion, TrainingCourse, TrainingPath, TrainingTarget } from "@/lib/domain/types";
import { placeholderPhoto } from "@/lib/mock/photo";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { employeesInScope } from "./scope";
import { courseFamily, representative } from "./training-results";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface PathRow { id: ID; name: string; target: TrainingTarget; courses: number; learners: number; active: boolean }
export interface PathDetail { id: ID; name: string; description: string; target: TrainingTarget; courses: { courseId: ID; seq: number; code: string; name: string; status: CourseStatus; required: boolean }[]; courseOptions: Option[]; progress: PathProgressRow[]; activity: AuditEntry[]; userNames: Record<ID, string>; canManage: boolean }
/** Tiến độ một người trong lộ trình: số khóa đã đạt, trạng thái chung theo các khóa bắt buộc */
export interface PathProgressRow { employeeId: ID; employeeCode: string; employeeName: string; siteName: string; passed: number; total: number; status: EnrollmentStatus; overdue: boolean; dueDate: ISODate | null }
export interface CourseRow { id: ID; code: string; name: string; category: CourseCategory; version: number; status: CourseStatus; lessons: number; questions: number; learners: number; passed: number }
export interface LearnerRow { id: ID; employeeId: ID; employeeCode: string; employeeName: string; siteName: string; courseId: ID; courseName: string; courseVersion: number; status: EnrollmentStatus; overdue: boolean; dueDate: ISODate | null; completedAt: ISODate | null; bestScore: number | null; attempts: number; source: "app" | "offline" }
export interface CourseDetail { course: TrainingCourse; status: CourseStatus; lessons: Lesson[]; quiz: Quiz | null; learners: LearnerRow[]; paths: { id: ID; name: string }[];
  /** Mọi phiên bản của khóa, mới nhất trước */
  versions: { id: ID; version: number; learners: number }[]; latestId: ID; activity: AuditEntry[]; userNames: Record<ID, string>; canManage: boolean }
/** Sửa khóa đã có người học thì kết quả nằm ở phiên bản mới: màn hình chuyển sang courseId này */
export interface EditedCourse { courseId: ID; version: number }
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

const isLatest = (c: TrainingCourse) => c.supersededById === null;
const familyOf = (db: Db, c: TrainingCourse) => db.trainingCourses.filter((x) => x.familyId === c.familyId).sort((a, b) => b.version - a.version);

/** Phiên bản cũ chỉ để xem: người đang học vẫn học trên đó, nhưng không sửa và không giao mới */
function superseded(ctx: Ctx, c: TrainingCourse): { ok: false; error: string } | null {
  return isLatest(c) ? null : { ok: false, error: `Khóa này đã có phiên bản ${familyOf(ctx.db, c)[0]!.version}. Mở phiên bản mới nhất để làm tiếp.` };
}

/**
 * Bản được phép sửa của một khóa (Q15). Chưa ai được giao: chính nó. Đã phát hành và có người học: nhân bản khóa, bài học và bài kiểm tra
 * thành phiên bản mới; ghi danh và lượt làm cũ ở lại phiên bản cũ; lộ trình trỏ sang phiên bản mới.
 * Gọi SAU khi dữ liệu nhập đã hợp lệ. Bài học và câu hỏi giữ số thứ tự nên tìm lại bằng seq.
 */
function editable(ctx: Ctx, c: TrainingCourse): TrainingCourse {
  const { db } = ctx;
  if (c.status !== "published" || !db.enrollments.some((e) => e.courseId === c.id)) return c;
  const next: TrainingCourse = { ...c, id: nextId("kh"), version: c.version + 1, supersededById: null };
  db.trainingCourses.push(next);
  c.supersededById = next.id;
  for (const l of lessonsOf(db, c.id)) db.lessons.push({ ...structuredClone(l), id: nextId("ls"), courseId: next.id });
  const quiz = quizOf(db, c.id);
  if (quiz) db.quizzes.push({ ...structuredClone(quiz), id: nextId("qz"), courseId: next.id, questions: quiz.questions.map((q) => ({ ...q, id: nextId("qq"), options: q.options.map((o) => ({ ...o, id: nextId("qo") })) })) });
  for (const p of db.trainingPaths) for (const x of p.courses) if (x.courseId === c.id) x.courseId = next.id;
  log(ctx, "training_course", next.id, "course.new_version", `Tạo phiên bản ${next.version} của khóa ${c.code}; người đang học giữ phiên bản ${c.version}`, { courseId: next.id, version: next.version }, { courseId: c.id, version: c.version });
  return next;
}
const edited = (c: TrainingCourse) => ({ ok: true as const, data: { courseId: c.id, version: c.version } });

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
    progress: pathProgress(ctx, p),
    courseOptions: db.trainingCourses.filter((c) => c.status === "published" && isLatest(c) && !p.courses.some((x) => x.courseId === c.id)).map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` })),
    activity: auditFor(db, "training_path", id), userNames: userNames(db), canManage: can(ctx.user, "training.manage"),
  };
}

function pathProgress(ctx: Ctx, p: TrainingPath): PathProgressRow[] {
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const enrolled = new Set(db.enrollments.filter((e) => e.pathId === p.id).map((e) => e.employeeId));
  const sites = siteNames(db);
  const courses = p.courses.map((c) => ({ family: courseFamily(db, c.courseId), required: c.required }));
  const needed = courses.some((c) => c.required) ? courses.filter((c) => c.required) : courses;
  return employeesInScope(db, ctx.scope).filter((e) => enrolled.has(e.id)).map((emp) => {
    const mine = db.enrollments.filter((e) => e.employeeId === emp.id);
    const of = (family: ID) => {
      const list = mine.filter((e) => courseFamily(db, e.courseId) === family);
      if (p.target === "new_hire") return representative(list);
      return list.length ? list.reduce((best, cur) => (cur.assignedAt >= best.assignedAt ? cur : best)) : undefined;
    };
    const states = needed.map((c) => of(c.family)?.status ?? "assigned");
    const open = mine.filter((e) => isOpen(e.status) && courses.some((c) => c.family === courseFamily(db, e.courseId)) && e.dueDate !== null).map((e) => e.dueDate!).sort();
    const status: EnrollmentStatus = states.length > 0 && states.every((x) => x === "passed") ? "passed" : states.includes("failed") ? "failed" : states.every((x) => x === "assigned") ? "assigned" : "in_progress";
    return {
      employeeId: emp.id, employeeCode: emp.code, employeeName: emp.fullName, siteName: sites.get(emp.id) ?? "Chưa phân công", passed: courses.filter((c) => of(c.family)?.passed).length, total: courses.length,
      status, overdue: open[0] !== undefined && open[0] < today, dueDate: open[0] ?? null,
    };
  }).sort((a, b) => Number(b.overdue) - Number(a.overdue) || Number(a.status === "passed") - Number(b.status === "passed") || a.employeeCode.localeCompare(b.employeeCode));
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
  const message = !course ? "Chọn khóa học" : p.courses.some((c) => courseFamily(ctx.db, c.courseId) === course.familyId) ? "Khóa này đã có trong lộ trình" : course.status !== "published" ? "Khóa này chưa phát hành" : !isLatest(course) ? "Khóa này đã có phiên bản mới hơn" : null;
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
    const mine = ctx.db.enrollments.filter((e) => e.employeeId === employeeId && courseFamily(ctx.db, e.courseId) === courseFamily(ctx.db, courseId));
    if (mine.some((e) => isOpen(e.status) || (skipPassed && e.passed))) continue;
    ctx.db.enrollments.push({ id: nextId("en"), employeeId, courseId, pathId, source: "app", assignedAt: toIsoVn(ctx.now), assignedBy: ctx.user.id, dueDate: parsed.data.dueDate, completedAt: null, bestScore: null, passed: false, status: "assigned" });
    assigned++;
  }
  return { ok: true, data: { assigned, skipped: ids.length * courses.length - assigned } };
}

/** Giao một khóa. Người đang học khóa này (kể cả phiên bản cũ) được bỏ qua; người đã đạt vẫn giao lại được (huấn luyện định kỳ). */
export function assignCourse(ctx: Ctx, courseId: ID, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const old = superseded(ctx, course);
  if (old) return old;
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
const siteNames = (db: Db) => new Map(db.assignments.filter((a) => a.endDate === null).map((a) => [a.employeeId, db.sites.find((s) => s.id === a.siteId)?.name ?? ""]));

/** Lượt học trong phạm vi. Lọc theo khóa thì gồm mọi phiên bản của khóa đó. */
export function listLearners(ctx: Ctx, filter: { courseId?: ID }): LearnerRow[] {
  requirePerm(ctx, "training.read");
  const { db } = ctx;
  const employees = new Map(employeesInScope(db, ctx.scope).map((e) => [e.id, e]));
  const courses = new Map(db.trainingCourses.map((c) => [c.id, c]));
  const siteOf = siteNames(db);
  const family = filter.courseId ? courseFamily(db, filter.courseId) : null;
  const today = toVnDate(ctx.now);
  return db.enrollments.filter((e) => employees.has(e.employeeId) && (!family || courses.get(e.courseId)!.familyId === family)).map((e) => {
    const emp = employees.get(e.employeeId)!;
    return {
      id: e.id, employeeId: emp.id, employeeCode: emp.code, employeeName: emp.fullName, siteName: siteOf.get(emp.id) ?? "Chưa phân công", courseId: e.courseId, courseName: courses.get(e.courseId)!.name, courseVersion: courses.get(e.courseId)!.version,
      status: e.status, overdue: isOpen(e.status) && e.dueDate !== null && e.dueDate < today, dueDate: e.dueDate, completedAt: e.completedAt, bestScore: e.bestScore,
      attempts: db.quizAttempts.filter((a) => a.enrollmentId === e.id && a.submittedAt !== null).length, source: e.source,
    };
  }).sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || a.employeeCode.localeCompare(b.employeeCode));
}

export function listCourses(ctx: Ctx): CourseRow[] {
  requirePerm(ctx, "training.read");
  const learners = listLearners(ctx, {});
  // Mỗi khóa một dòng: bản mới nhất, số lượt học cộng mọi phiên bản
  return ctx.db.trainingCourses.filter(isLatest).map((c) => {
    const mine = learners.filter((l) => courseFamily(ctx.db, l.courseId) === c.familyId);
    return { id: c.id, code: c.code, name: c.name, category: c.category, version: c.version, status: c.status, lessons: lessonsOf(ctx.db, c.id).length, questions: quizOf(ctx.db, c.id)?.questions.length ?? 0, learners: mine.length, passed: mine.filter((l) => l.status === "passed").length };
  });
}

export function getCourse(ctx: Ctx, id: ID): CourseDetail {
  requirePerm(ctx, "training.read");
  const course = findCourse(ctx, id);
  const { db } = ctx;
  const family = familyOf(db, course);
  const ids = new Set(family.map((c) => c.id));
  const learners = listLearners(ctx, { courseId: id });
  return {
    course, status: course.status, lessons: lessonsOf(db, id), quiz: quizOf(db, id), learners, paths: db.trainingPaths.filter((p) => p.courses.some((c) => ids.has(c.courseId))).map((p) => ({ id: p.id, name: p.name })),
    versions: family.map((c) => ({ id: c.id, version: c.version, learners: learners.filter((l) => l.courseId === c.id).length })), latestId: family[0]!.id,
    activity: db.audit.filter((a) => a.entityType === "training_course" && ids.has(a.entityId)).reverse(), userNames: userNames(db), canManage: can(ctx.user, "training.manage") && isLatest(course),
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

export function updateCourse(ctx: Ctx, id: ID, raw: unknown): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, id);
  const old = superseded(ctx, c);
  if (old) return old;
  const parsed = trainingCourseSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (ctx.db.trainingCourses.some((x) => x.code === parsed.data.code && x.familyId !== c.familyId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã khóa đã có" } };
  const before = { code: c.code, name: c.name, category: c.category, description: c.description };
  const target = editable(ctx, c);
  Object.assign(target, parsed.data);
  log(ctx, "training_course", target.id, "course.update", `Sửa thông tin khóa ${target.name}`, parsed.data, before);
  return edited(target);
}

// ===== Bài học =====
function lessonContent(v: ReturnType<typeof lessonSchema.parse>, seq: number, prev: Lesson | null): Omit<Lesson, "id" | "courseId" | "seq"> {
  const { fileName, body, ...rest } = v;
  const hasFile = rest.contentType === "pdf" || rest.contentType === "video";
  return {
    ...rest, body: body || null,
    file: !hasFile ? null : prev?.file?.name === fileName ? prev.file : { name: fileName, sizeKb: 1024 },
    // Bản demo không tải ảnh lên: tạo ảnh mẫu ghi tên bài
    imageUrl: rest.contentType !== "image" ? null : prev?.imageUrl && prev.title === rest.title ? prev.imageUrl : placeholderPhoto(rest.title, (seq * 47 + 200) % 360),
  };
}

export function addLesson(ctx: Ctx, courseId: ID, raw: unknown): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const old = superseded(ctx, course);
  if (old) return old;
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const target = editable(ctx, course);
  const seq = lessonsOf(ctx.db, target.id).length + 1;
  ctx.db.lessons.push({ id: nextId("ls"), courseId: target.id, seq, ...lessonContent(parsed.data, seq, null) });
  log(ctx, "training_course", target.id, "course.add_lesson", `Thêm bài ${parsed.data.title}`, parsed.data);
  return edited(target);
}

export function updateLesson(ctx: Ctx, courseId: ID, lessonId: ID, raw: unknown): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const old = superseded(ctx, course);
  if (old) return old;
  const lesson = lessonsOf(ctx.db, courseId).find((l) => l.id === lessonId);
  if (!lesson) throw new NotFoundError("Không tìm thấy bài học.");
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const before = { title: lesson.title, contentType: lesson.contentType, body: lesson.body, minReadSeconds: lesson.minReadSeconds };
  const target = editable(ctx, course);
  const mine = lessonsOf(ctx.db, target.id).find((l) => l.seq === lesson.seq)!;
  Object.assign(mine, lessonContent(parsed.data, mine.seq, { ...mine }));
  log(ctx, "training_course", target.id, "course.update_lesson", `Sửa bài ${mine.title}`, parsed.data, before);
  return edited(target);
}

export function removeLesson(ctx: Ctx, courseId: ID, lessonId: ID): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const old = superseded(ctx, c);
  if (old) return old;
  const lessons = lessonsOf(ctx.db, courseId);
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) throw new NotFoundError("Không tìm thấy bài học.");
  if (c.status === "published" && lessons.length === 1) return { ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 bài học." };
  const target = editable(ctx, c);
  ctx.db.lessons = ctx.db.lessons.filter((l) => !(l.courseId === target.id && l.seq === lesson.seq));
  lessonsOf(ctx.db, target.id).forEach((l, i) => { l.seq = i + 1; });
  log(ctx, "training_course", target.id, "course.remove_lesson", `Xóa bài ${lesson.title}`, null, { title: lesson.title });
  return edited(target);
}

// ===== Bài kiểm tra =====
export function updateQuizSettings(ctx: Ctx, courseId: ID, raw: unknown): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const old = superseded(ctx, c);
  if (old) return old;
  const parsed = quizSettingsSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const current = quizOf(ctx.db, courseId);
  if (parsed.data.quizType === "checklist" && current?.questions.some((q) => q.questionType !== "checklist")) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { quizType: "Bài đang có câu trắc nghiệm. Xóa hoặc đổi các câu đó sang Checklist trước." } };
  const before = current && { quizType: current.quizType, passScore: current.passScore, maxAttempts: current.maxAttempts, timeLimitMin: current.timeLimitMin, shuffleQuestions: current.shuffleQuestions };
  const target = editable(ctx, c);
  const quiz = quizOf(ctx.db, target.id);
  if (quiz) Object.assign(quiz, parsed.data);
  else ctx.db.quizzes.push({ id: nextId("qz"), courseId: target.id, questions: [], ...parsed.data });
  log(ctx, "training_course", target.id, "course.quiz_settings", `${quiz ? "Sửa" : "Tạo"} bài kiểm tra khóa ${c.name}`, parsed.data, before);
  return edited(target);
}

/** Kiểm câu hỏi theo hình dạng và theo loại bài: bài Checklist chỉ nhận câu Checklist */
function parseQuestion(quiz: Quiz, raw: unknown): { ok: true; data: Omit<QuizQuestion, "id" | "seq"> } | Extract<ActionResult, { ok: false }> {
  const parsed = quizQuestionSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (quiz.quizType === "checklist" && parsed.data.questionType !== "checklist") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { questionType: "Bài Checklist chỉ nhận câu dạng Checklist" } };
  return { ok: true, data: { ...parsed.data, options: parsed.data.options.map((o, i) => ({ id: nextId("qo"), seq: i + 1, ...o })) } };
}

export function addQuestion(ctx: Ctx, courseId: ID, raw: unknown): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const old = superseded(ctx, course);
  if (old) return old;
  const current = quizOf(ctx.db, courseId);
  if (!current) return { ok: false, error: "Tạo bài kiểm tra trước khi thêm câu hỏi." };
  const q = parseQuestion(current, raw);
  if (!q.ok) return q;
  const target = editable(ctx, course);
  const quiz = quizOf(ctx.db, target.id)!;
  quiz.questions.push({ id: nextId("qq"), seq: quiz.questions.length + 1, ...q.data });
  log(ctx, "training_course", target.id, "course.add_question", "Thêm câu hỏi", { content: q.data.content });
  return edited(target);
}

function findQuestion(ctx: Ctx, courseId: ID, questionId: ID): { quiz: Quiz; question: QuizQuestion } {
  const quiz = quizOf(ctx.db, courseId);
  const question = quiz?.questions.find((x) => x.id === questionId);
  if (!quiz || !question) throw new NotFoundError("Không tìm thấy câu hỏi.");
  return { quiz, question };
}

export function updateQuestion(ctx: Ctx, courseId: ID, questionId: ID, raw: unknown): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const old = superseded(ctx, c);
  if (old) return old;
  const { quiz, question } = findQuestion(ctx, courseId, questionId);
  const q = parseQuestion(quiz, raw);
  if (!q.ok) return q;
  const before = { content: question.content, points: question.points, options: question.options.map((o) => ({ content: o.content, isCorrect: o.isCorrect })) };
  const target = editable(ctx, c);
  Object.assign(quizOf(ctx.db, target.id)!.questions.find((x) => x.seq === question.seq)!, q.data);
  log(ctx, "training_course", target.id, "course.update_question", `Sửa câu ${question.seq}`, { content: q.data.content, points: q.data.points, options: q.data.options.map((o) => ({ content: o.content, isCorrect: o.isCorrect })) }, before);
  return edited(target);
}

export function removeQuestion(ctx: Ctx, courseId: ID, questionId: ID): ActionResult<EditedCourse> {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const old = superseded(ctx, c);
  if (old) return old;
  const { quiz, question } = findQuestion(ctx, courseId, questionId);
  if (c.status === "published" && quiz.questions.length === 1) return { ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 câu hỏi." };
  const target = editable(ctx, c);
  const mine = quizOf(ctx.db, target.id)!;
  mine.questions = mine.questions.filter((x) => x.seq !== question.seq).map((x, i) => ({ ...x, seq: i + 1 }));
  log(ctx, "training_course", target.id, "course.remove_question", "Xóa câu hỏi", null, { content: question.content });
  return edited(target);
}
