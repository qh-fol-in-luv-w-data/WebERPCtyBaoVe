import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  addLesson, addPathCourse, addQuestion, assignCourse, assignPath, createCourse, createPath, getCourse, getPath, learnerOptions, listCourses, listLearners, listPaths, publishCourse, removeLesson, removeQuestion, updateQuizSettings,
} from "@/lib/data/training-admin";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const C = DOT2.courses;
const hr = () => ctxFor(IDS.users.hr);
const mgr = () => ctxFor(IDS.users.managerHn);
const empOf = (uid: string) => getDb().users.find((u) => u.id === uid)!.employeeId!;
const draftLesson = { title: "Bài mở đầu", contentType: "text", body: "Nội dung đủ dài cho một bài học.", fileName: "", minReadSeconds: "5" };
const question = { questionType: "single", content: "Câu hỏi mẫu?", points: "1", options: [{ content: "Đúng", isCorrect: true }, { content: "Sai", isCorrect: false }] };

describe("data/training-admin", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("xem được thì không mặc nhiên sửa được", () => {
    expect(listPaths(mgr()).map((p) => p.courses)).toEqual([3, 1]);
    expect(listCourses(mgr()).find((c) => c.id === C.pc01)).toMatchObject({ lessons: 2, questions: 4, status: "published" });
    expect(() => createCourse(mgr(), {})).toThrow(ForbiddenError);
    expect(() => assignCourse(mgr(), C.pc01, {})).toThrow(ForbiddenError);
    expect(() => listPaths(ctxFor(IDS.users.guardS1))).toThrow(ForbiddenError);
    expect(() => getCourse(mgr(), "khong-co")).toThrow(NotFoundError);
  });
  it("soạn khóa: mã không trùng, chưa có bài thì chưa phát hành được, phát hành rồi mới giao được", () => {
    expect(createCourse(hr(), { code: "PC01", name: "Khóa trùng mã", category: "professional", description: "" })).toMatchObject({ ok: false, fieldErrors: { code: "Mã khóa đã có" } });
    const r = createCourse(hr(), { code: "gt01", name: "Giao tiếp với khách", category: "culture", description: "" });
    if (!r.ok) throw new Error(r.error);
    const id = r.data.id;
    expect(publishCourse(hr(), id)).toEqual({ ok: false, error: "Thêm ít nhất 1 bài học trước khi phát hành." });
    expect(addLesson(hr(), id, draftLesson).ok).toBe(true);
    expect(addLesson(hr(), id, { ...draftLesson, title: "Phim mẫu", contentType: "video", body: "", fileName: "phim.mp4" }).ok).toBe(true);
    expect(getCourse(hr(), id).lessons.map((l) => [l.seq, l.title, l.file?.name ?? null])).toEqual([[1, "Bài mở đầu", null], [2, "Phim mẫu", "phim.mp4"]]);
    expect(updateQuizSettings(hr(), id, { title: "Kiểm tra giao tiếp", passScore: "70", maxAttempts: "3", timeLimitMin: "", shuffleQuestions: "khong" }).ok).toBe(true);
    expect(publishCourse(hr(), id)).toEqual({ ok: false, error: "Bài kiểm tra chưa có câu hỏi nào." });
    expect(addQuestion(hr(), id, question).ok).toBe(true);
    const due = { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" };
    expect(assignCourse(hr(), id, due)).toEqual({ ok: false, error: "Chỉ giao được khóa đã phát hành." });
    expect(publishCourse(hr(), id).ok).toBe(true);
    expect(assignCourse(hr(), id, due)).toEqual({ ok: true, data: { assigned: 1, skipped: 0 } });
    expect(getCourse(hr(), id)).toMatchObject({ status: "published", course: { version: 1 }, quiz: { timeLimitMin: null, questions: [{ content: "Câu hỏi mẫu?" }] } });
  });
  it("giao khóa: bỏ qua người đang học, chặn hạn quá khứ và nhân viên lạ", () => {
    const ids = [empOf(IDS.users.guardS1), empOf(IDS.users.guardS4)];
    expect(assignCourse(hr(), C.pc01, { employeeIds: ids, dueDate: "2026-12-09" })).toMatchObject({ ok: false, fieldErrors: { dueDate: expect.stringContaining("trước hôm nay") } });
    expect(assignCourse(hr(), C.pc01, { employeeIds: ["nv-la"], dueDate: "2026-12-31" })).toMatchObject({ ok: false });
    expect(assignCourse(hr(), C.pc01, { employeeIds: ids, dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 1, skipped: 1 } });
    expect(getDb().enrollments.at(-1)).toMatchObject({ employeeId: ids[1], courseId: C.pc01, source: "app", status: "assigned", dueDate: "2026-12-31", assignedBy: IDS.users.hr });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "course.assign", entityType: "training_course", entityId: C.pc01 });
  });
  it("lộ trình: thêm khóa một lần, giao cả lộ trình bỏ qua khóa đã đạt", () => {
    const r = createPath(hr(), { name: "Lộ trình chỉ huy", description: "", target: "commander" });
    if (!r.ok) throw new Error(r.error);
    expect(assignPath(hr(), r.data.id, { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" })).toEqual({ ok: false, error: "Lộ trình chưa có khóa nào đã phát hành." });
    expect(addPathCourse(hr(), r.data.id, { courseId: C.pc01, required: "co" }).ok).toBe(true);
    expect(addPathCourse(hr(), r.data.id, { courseId: C.pc01, required: "co" })).toMatchObject({ ok: false, fieldErrors: { courseId: "Khóa này đã có trong lộ trình" } });
    expect(addPathCourse(hr(), r.data.id, { courseId: C.ch01, required: "co" })).toMatchObject({ ok: false, fieldErrors: { courseId: "Khóa này chưa phát hành" } });
    expect(getPath(hr(), r.data.id).courses.map((c) => c.code)).toEqual(["PC01"]);
    const employeeId = getDb().employees.find((e) => ["VH01", "KL01", "NV01"].every((code) => getDb().enrollments.some((x) => x.employeeId === e.id && x.passed && x.courseId === getDb().trainingCourses.find((c) => c.code === code)!.id)))!.id;
    expect(assignPath(hr(), DOT2.paths.newHire, { employeeIds: [employeeId], dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 0, skipped: 3 } });
  });
  it("đang có người làm bài thì không sửa câu hỏi; khóa đã phát hành phải còn ít nhất 1 bài và 1 câu", () => {
    getDb().quizAttempts.push({ id: "qa-x", enrollmentId: DOT2.enrollmentPc01, quizId: "qz-pc01", attemptNo: 1, questionOrder: [], startedAt: "2026-12-10T21:25:00+07:00", submittedAt: null, score: null, passed: null, late: false, answers: [] });
    expect(removeQuestion(hr(), C.pc01, "qz-pc01-q1")).toEqual({ ok: false, error: "Có người đang làm bài này. Thử lại sau khi họ nộp." });
    getDb().quizAttempts.pop();
    for (const n of [1, 2, 3]) expect(removeQuestion(hr(), C.pc01, `qz-pc01-q${n}`).ok).toBe(true);
    expect(removeQuestion(hr(), C.pc01, "qz-pc01-q4")).toEqual({ ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 câu hỏi." });
    expect(removeLesson(hr(), C.pc01, "ls-pc01-1").ok).toBe(true);
    expect(getCourse(hr(), C.pc01)).toMatchObject({ course: { version: 5 }, lessons: [{ seq: 1 }] }); // 1 + 3 câu + 1 bài (Q15)
    expect(removeLesson(hr(), C.pc01, "ls-pc01-2")).toEqual({ ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 bài học." });
  });
  it("học viên theo phạm vi: quản lý HN không thấy người chi nhánh HCM", () => {
    const branch = (id: string) => getDb().employees.find((e) => e.id === id)!.branchId;
    const rows = listLearners(mgr(), {});
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => branch(r.employeeId))).size).toBe(1);
    expect(listLearners(hr(), {}).length).toBeGreaterThan(rows.length);
    expect(listLearners(hr(), { courseId: C.pc01 })).toHaveLength(1);
    expect(learnerOptions(hr()).every((o) => getDb().employees.find((e) => e.id === o.value)!.status !== "terminated")).toBe(true);
  });
});
