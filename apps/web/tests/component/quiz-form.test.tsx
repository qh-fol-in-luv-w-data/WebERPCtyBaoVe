// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QuizForm } from "@/app/m/(app)/hoc-tap/[enrollmentId]/kiem-tra/quiz-form";
import type { QuizPaper } from "@/lib/data/training-learn";

const submit = vi.fn<(id: string, answers: unknown) => Promise<unknown>>(async () => ({ ok: true, data: { score: 50, passed: false, late: false, attemptsLeft: 2, correct: 1, total: 2 } }));
vi.mock("@/app/m/(app)/hoc-tap/actions", () => ({ submitAttemptAction: (id: string, a: unknown) => submit(id, a) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

const paper: QuizPaper = {
  attemptId: "qa-1", attemptNo: 1, maxAttempts: 3, title: "Kiểm tra PCCC", passScore: 75, deadline: null,
  questions: [
    { id: "q1", content: "Số báo cháy?", questionType: "single", options: [{ id: "a", content: "113" }, { id: "b", content: "114" }] },
    { id: "q2", content: "Việc phải làm?", questionType: "multi", options: [{ id: "c", content: "Báo động" }, { id: "d", content: "Gọi 114" }] },
  ],
};
beforeEach(() => { submit.mockClear(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

it("một đáp án dùng radio, nhiều đáp án dùng checkbox; nộp gửi đúng lựa chọn và hiện kết quả", async () => {
  render(<QuizForm enrollmentId="en-1" paper={paper} secondsLeft={null} />);
  fireEvent.click(within(screen.getByRole("group", { name: /Số báo cháy/ })).getByRole("radio", { name: "114" }));
  const multi = within(screen.getByRole("group", { name: /Việc phải làm/ }));
  fireEvent.click(multi.getByRole("checkbox", { name: "Báo động" }));
  fireEvent.click(multi.getByRole("checkbox", { name: "Gọi 114" }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nộp bài" })); });
  expect(submit).toHaveBeenCalledWith("qa-1", { q1: ["b"], q2: ["c", "d"] });
  expect(screen.getByRole("heading", { name: "Chưa đạt" })).toBeVisible();
  expect(screen.getByText("50 điểm · đúng 1/2 câu")).toBeVisible();
  expect(screen.getByText("Còn 2 lượt làm bài.")).toBeVisible();
});
it("còn câu trống thì hỏi lại, chưa nộp", async () => {
  render(<QuizForm enrollmentId="en-1" paper={paper} secondsLeft={null} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nộp bài" })); });
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByText("Còn 2 câu chưa trả lời. Bấm Nộp bài lần nữa để nộp.")).toBeVisible();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nộp bài" })); });
  expect(submit).toHaveBeenCalledTimes(1);
});
it("hết giờ thì tự nộp một lần với các câu đã chọn", async () => {
  render(<QuizForm enrollmentId="en-1" paper={paper} secondsLeft={3} />);
  fireEvent.click(screen.getByRole("radio", { name: "114" }));
  expect(screen.getByRole("timer")).toHaveTextContent("0:03");
  await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith("qa-1", { q1: ["b"], q2: [] });
});
