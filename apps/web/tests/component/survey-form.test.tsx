// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { SurveyForm } from "@/app/s/[token]/survey-form";
import type { SurveyQuestion } from "@/lib/domain/types";

const submit = vi.fn<(token: string, values: unknown) => Promise<unknown>>(async () => ({ ok: true, data: { pass: false } }));
vi.mock("@/app/s/[token]/actions", () => ({ submitSurveyAction: (t: string, v: unknown) => submit(t, v) }));
beforeEach(() => submit.mockClear());

const questions: SurveyQuestion[] = [
  { id: "sq-1", seq: 1, questionType: "pass_fail", content: "Giờ trực đúng", perSite: true, required: true },
  { id: "sq-2", seq: 2, questionType: "text", content: "Đề nghị", perSite: false, required: false },
];
const sites = [{ id: "s-1", name: "Tòa A" }, { id: "s-2", name: "Tòa B" }];
const group = (name: string) => within(screen.getByRole("radiogroup", { name }));

it("hỏi từng mục tiêu; Không đạt mở ô nêu vấn đề và bắt buộc nhập", async () => {
  render(<SurveyForm token="tok" questions={questions} sites={sites} />);
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findAllByText("Chọn câu trả lời")).toHaveLength(2);
  await userEvent.click(group("Giờ trực đúng, Tòa A").getByRole("radio", { name: "Đạt" }));
  await userEvent.click(group("Giờ trực đúng, Tòa B").getByRole("radio", { name: "Không đạt" }));
  expect(screen.queryByLabelText("Vấn đề chưa đạt tại Tòa A")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findByText("Nêu vấn đề chưa đạt (ít nhất 5 ký tự)")).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Vấn đề chưa đạt tại Tòa B"), "Đổi ca trễ 20 phút");
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(submit).toHaveBeenCalledWith("tok", { answers: { "sq-1__s-1": { value: "pass", comment: "" }, "sq-1__s-2": { value: "fail", comment: "Đổi ca trễ 20 phút" }, "sq-2": { value: "", comment: "" } }, generalComment: "" });
  expect(await screen.findByText(/Đã nhận đánh giá của Quý khách/)).toBeVisible();
});

it("link hết hiệu lực lúc gửi thì báo lỗi, giữ nội dung đã nhập", async () => {
  submit.mockResolvedValueOnce({ ok: false, error: "Link không còn hiệu lực." });
  render(<SurveyForm token="tok" questions={[questions[1]!]} sites={sites} />);
  await userEvent.type(screen.getByLabelText("Đề nghị"), "Thêm đèn");
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findByText("Link không còn hiệu lực.")).toBeVisible();
  expect(screen.getByLabelText("Đề nghị")).toHaveValue("Thêm đèn");
});
