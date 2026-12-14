import { describe, expect, it } from "vitest";
import { attemptDeadline, canStartAttempt, gradeAttempt, gradeQuestion, isLate, questionOrder } from "@/lib/domain/quiz";
import type { QuestionType, Quiz, QuizQuestion } from "@/lib/domain/types";

const q = (id: string, questionType: QuestionType, correct: string[], options = ["a", "b", "c"], points = 1): QuizQuestion =>
  ({ id, seq: 1, questionType, content: id, points, options: options.map((o, i) => ({ id: o, seq: i + 1, content: o, isCorrect: correct.includes(o) })) });
const quiz = (questions: QuizQuestion[], over: Partial<Quiz> = {}): Quiz => ({ id: "qz", courseId: "c", title: "t", quizType: "test", passScore: 75, maxAttempts: 3, timeLimitMin: 10, shuffleQuestions: true, questions, ...over });

describe("chấm điểm (Q8)", () => {
  it("một đáp án: đúng khi chọn đúng một phương án đúng", () => {
    expect(gradeQuestion(q("1", "single", ["a"]), ["a"]).isCorrect).toBe(true);
    expect(gradeQuestion(q("1", "single", ["a"]), ["a", "b"]).isCorrect).toBe(false);
    expect(gradeQuestion(q("1", "true_false", ["b"]), []).isCorrect).toBe(false);
  });
  it("nhiều đáp án: tập chọn phải bằng đúng tập đáp án, không có điểm từng phần", () => {
    expect(gradeQuestion(q("1", "multi", ["a", "c"]), ["c", "a"]).pointsAwarded).toBe(1);
    expect(gradeQuestion(q("1", "multi", ["a", "c"]), ["a"]).pointsAwarded).toBe(0);
    expect(gradeQuestion(q("1", "multi", ["a", "c"]), ["a", "b", "c"]).pointsAwarded).toBe(0);
  });
  it("checklist: đủ mục bắt buộc là đúng, tích thêm không trừ", () => {
    expect(gradeQuestion(q("1", "checklist", ["a", "b"]), ["a", "b", "c"]).isCorrect).toBe(true);
    expect(gradeQuestion(q("1", "checklist", ["a", "b"]), ["a"]).isCorrect).toBe(false);
  });
  it("phương án lạ bị bỏ qua, chọn trùng chỉ tính một", () => {
    expect(gradeQuestion(q("1", "single", ["a"]), ["a", "a", "zzz"])).toMatchObject({ isCorrect: true, selectedOptionIds: ["a"] });
  });
  it("điểm có trọng số, làm tròn, đạt khi ≥ điểm chuẩn", () => {
    const z = quiz([q("1", "single", ["a"], undefined, 2), q("2", "single", ["a"])], { passScore: 67 });
    expect(gradeAttempt(z, { "1": ["a"] })).toMatchObject({ score: 67, passed: true });
    expect(gradeAttempt(z, {})).toMatchObject({ score: 0, passed: false });
    expect(gradeAttempt(quiz([]), {})).toMatchObject({ score: 0, passed: false });
  });
});

describe("lượt làm", () => {
  const z = quiz(["1", "2", "3", "4", "5", "6"].map((id) => q(id, "single", ["a"])));
  it("thứ tự câu xáo cố định theo id lượt (Q13)", () => {
    expect(questionOrder(z, "qa-1")).toEqual(questionOrder(z, "qa-1"));
    expect([...questionOrder(z, "qa-1")].sort()).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(new Set(["qa-1", "qa-2", "qa-3", "qa-4"].map((k) => questionOrder(z, k).join())).size).toBeGreaterThan(1);
    expect(questionOrder({ ...z, shuffleQuestions: false }, "qa-1")).toEqual(["1", "2", "3", "4", "5", "6"]);
  });
  it("hạn giờ và ân hạn 60 giây (Q12)", () => {
    const startedAt = "2026-12-10T21:00:00+07:00";
    expect(attemptDeadline(z, startedAt)!.toISOString()).toBe("2026-12-10T14:10:00.000Z");
    expect(isLate(z, startedAt, new Date("2026-12-10T21:11:00+07:00"))).toBe(false);
    expect(isLate(z, startedAt, new Date("2026-12-10T21:11:01+07:00"))).toBe(true);
    expect(isLate({ ...z, timeLimitMin: null }, startedAt, new Date("2027-01-01T00:00:00+07:00"))).toBe(false);
  });
  it("được làm khi chưa đạt và còn lượt (Q9)", () => {
    expect(canStartAttempt(z, { passed: false }, 2)).toBe(true);
    expect(canStartAttempt(z, { passed: false }, 3)).toBe(false);
    expect(canStartAttempt(z, { passed: true }, 1)).toBe(false);
  });
});
