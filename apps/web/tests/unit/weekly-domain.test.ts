import { describe, expect, it } from "vitest";
import { weeklyReviewSchema, weeklySubmitSchema } from "@/lib/domain/weekly-schema";
import type { WeeklyTemplateItem } from "@/lib/domain/types";

const items: WeeklyTemplateItem[] = [
  { id: "a", seq: 1, itemType: "checkbox", content: "Quân số", required: true }, { id: "b", seq: 2, itemType: "number", content: "Kiểm tra đêm", required: true },
  { id: "c", seq: 3, itemType: "rating", content: "Tự đánh giá", required: true }, { id: "d", seq: 4, itemType: "text", content: "Ý kiến KH", required: false },
];
const ok = { answers: { a: { value: "ok", note: "" }, b: { value: "2", note: "" }, c: { value: "4", note: "" } }, backlog: [{ actionItemId: "x", decision: "carry", note: "Chờ vật tư" }], newItems: [], recommendation: "" };
const paths = (raw: unknown, backlog = ["x"]) => weeklySubmitSchema(items, backlog).safeParse(raw).error?.issues.map((i) => i.path.join(".")) ?? [];

describe("schema nộp báo cáo tuần", () => {
  it("đủ câu bắt buộc thì qua, câu không bắt buộc được bỏ trống", () => expect(paths(ok)).toEqual([]));
  it("thiếu câu bắt buộc, sai kiểu số, sai thang điểm", () => {
    expect(paths({ ...ok, answers: {} })).toEqual(["answers.a.value", "answers.b.value", "answers.c.value"]);
    expect(paths({ ...ok, answers: { ...ok.answers, b: { value: "hai", note: "" }, c: { value: "6", note: "" } } })).toEqual(["answers.b.value", "answers.c.value"]);
  });
  it("mục không đạt phải ghi rõ", () => expect(paths({ ...ok, answers: { ...ok.answers, a: { value: "not_ok", note: "" } } })).toEqual(["answers.a.note"]));
  it("mọi tồn đọng phải có quyết định và ghi chú", () => {
    expect(paths({ ...ok, backlog: [] })).toEqual(["backlog.0.decision"]);
    expect(paths({ ...ok, backlog: [{ actionItemId: "x", decision: "done", note: "" }] })).toEqual(["backlog.0.note"]);
  });
  it("trả lại bắt buộc nhận xét, duyệt thì không", () => {
    expect(weeklyReviewSchema.safeParse({ decision: "return", note: "" }).success).toBe(false);
    expect(weeklyReviewSchema.safeParse({ decision: "approve", note: "" }).success).toBe(true);
  });
});
