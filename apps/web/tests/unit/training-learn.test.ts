import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { completeLesson, getAttempt, myCourse, myCourses, openLesson, startAttempt, submitAttempt } from "@/lib/data/training-learn";
import { courseResultsOf } from "@/lib/data/training-results";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const EN = DOT2.enrollmentPc01;
const me = () => ctxFor(IDS.users.guardS1);
const quiz = () => getDb().quizzes.find((q) => q.courseId === DOT2.courses.pc01)!;
const right = () => Object.fromEntries(quiz().questions.map((q) => [q.id, q.options.filter((o) => o.isCorrect).map((o) => o.id)]));
const tick = (seconds: number) => setNow(new Date(ctxFor(IDS.users.guardS1).now.getTime() + seconds * 1000).toISOString());
function learnAll() {
  for (const id of ["ls-pc01-1", "ls-pc01-2"]) { openLesson(me(), EN, id); tick(11); expect(completeLesson(me(), EN, id).ok).toBe(true); }
}
function attempt() { const r = startAttempt(me(), EN); if (!r.ok) throw new Error(r.error); return r.data.id; }

describe("data/training-learn", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chỉ thấy khóa của mình, khóa phải học trước", () => {
    const list = myCourses(me());
    expect(list[0]).toMatchObject({ enrollmentId: EN, courseName: "Phòng cháy chữa cháy cơ bản", lessonsDone: 0, lessonsTotal: 2, dueDate: "2026-12-17" });
    expect(() => myCourse(ctxFor(IDS.users.guardS4), EN)).toThrow(ForbiddenError);
    expect(() => myCourse(me(), "en-la")).toThrow(NotFoundError);
    expect(() => myCourses(ctxFor(IDS.users.hr))).toThrow(ForbiddenError);
  });
  it("hoàn thành bài: phải mở bài và đủ thời gian đọc; bài sau khóa tới khi xong bài trước", () => {
    expect(() => openLesson(me(), EN, "ls-pc01-2")).toThrow(NotFoundError);
    expect(completeLesson(me(), EN, "ls-pc01-1")).toEqual({ ok: false, error: "Mở bài trước khi hoàn thành." });
    openLesson(me(), EN, "ls-pc01-1");
    tick(4);
    expect(completeLesson(me(), EN, "ls-pc01-1")).toEqual({ ok: false, error: "Đọc thêm 6 giây nữa rồi hoàn thành." });
    tick(6);
    expect(completeLesson(me(), EN, "ls-pc01-1").ok).toBe(true);
    expect(getDb().enrollments.find((e) => e.id === EN)!.status).toBe("in_progress");
    expect(openLesson(me(), EN, "ls-pc01-2").lesson.title).toBe("Sử dụng bình chữa cháy");
  });
  it("bài kiểm tra khóa tới khi xong mọi bài; đề không lộ đáp án; tải lại làm tiếp lượt cũ", () => {
    expect(startAttempt(me(), EN)).toEqual({ ok: false, error: "Học xong các bài trước khi làm bài kiểm tra." });
    learnAll();
    const id = attempt();
    expect(attempt()).toBe(id);
    const paper = getAttempt(me(), EN)!;
    expect(paper.questions).toHaveLength(4);
    expect(JSON.stringify(paper)).not.toContain("isCorrect");
  });
  it("trượt → làm lại → đạt: điểm cao nhất vào hồ sơ", () => {
    learnAll();
    const first = submitAttempt(me(), attempt(), { answers: { "qz-pc01-q1": ["qz-pc01-q1-a"] } });
    expect(first).toEqual({ ok: true, data: { score: 25, passed: false, late: false, attemptsLeft: 2, correct: 1, total: 4 } });
    expect(courseResultsOf(getDb(), me().user.employeeId!).find((r) => r.id === EN)).toMatchObject({ completedAt: null, bestScore: 25 });
    const second = submitAttempt(me(), attempt(), { answers: right() });
    expect(second).toMatchObject({ ok: true, data: { score: 100, passed: true } });
    expect(courseResultsOf(getDb(), me().user.employeeId!).find((r) => r.id === EN)).toMatchObject({ completedAt: "2026-12-10", bestScore: 100, passed: true });
    expect(startAttempt(me(), EN)).toMatchObject({ ok: false, error: "Bạn đã đạt bài kiểm tra này." });
    expect(getDb().audit.some((a) => a.action === "course.complete" && a.entityId === EN)).toBe(true);
  });
  it("hết lượt chưa đạt → chưa đạt khóa; nộp lại lượt đã nộp bị chặn", () => {
    learnAll();
    let id = "";
    for (let i = 0; i < 3; i++) { id = attempt(); expect(submitAttempt(me(), id, { answers: {} }).ok).toBe(true); }
    expect(getDb().enrollments.find((e) => e.id === EN)).toMatchObject({ status: "failed", passed: false, completedAt: "2026-12-10", bestScore: 0 });
    expect(startAttempt(me(), EN)).toMatchObject({ ok: false, error: "Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa." });
    expect(submitAttempt(me(), id, { answers: right() })).toMatchObject({ ok: false, error: "Bài này đã nộp." });
  });
  it("nộp quá giờ và quá ân hạn: 0 điểm dù đúng hết (Q12)", () => {
    learnAll();
    const id = attempt();
    tick(10 * 60 + 61);
    expect(submitAttempt(me(), id, { answers: right() })).toMatchObject({ ok: true, data: { score: 0, passed: false, late: true } });
  });
  it("không nộp được lượt của người khác", () => {
    learnAll();
    const id = attempt();
    expect(() => submitAttempt(ctxFor(IDS.users.guardS4), id, { answers: right() })).toThrow(ForbiddenError);
  });
});
