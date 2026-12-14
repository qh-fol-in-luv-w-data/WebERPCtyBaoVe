import { z } from "zod";
import { requiredDate } from "./action-schema";
import type { ID, WeeklyTemplateItem } from "./types";

const answer = z.object({ value: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"), note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự") });
const base = {
  answers: z.record(z.string(), answer),
  backlog: z.array(z.object({ actionItemId: z.string().min(1), decision: z.enum(["", "done", "carry"], { error: "Chọn cách xử lý" }), note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự") })),
  newItems: z.array(z.object({ title: z.string().trim().min(5, "Ghi nội dung việc (ít nhất 5 ký tự)").max(150, "Nội dung việc tối đa 150 ký tự"), dueDate: requiredDate("Chọn hạn xử lý") })).max(10, "Tối đa 10 việc mới mỗi tuần"),
  recommendation: z.string().trim().max(2000, "Đề xuất tối đa 2000 ký tự"),
};

/** Lưu nháp: chỉ kiểm hình dạng và độ dài, việc mới chưa ghi xong vẫn lưu được */
export const weeklyDraftSchema = z.object({ ...base, newItems: z.array(z.object({ title: z.string().trim().max(150, "Nội dung việc tối đa 150 ký tự"), dueDate: z.string() })).max(10, "Tối đa 10 việc mới mỗi tuần") });
export type WeeklyFormInput = z.infer<typeof weeklyDraftSchema>;

/** Nộp: kiểm theo từng mục của mẫu đang dùng và mọi việc tồn đọng */
export function weeklySubmitSchema(items: WeeklyTemplateItem[], backlogIds: ID[]) {
  return z.object(base).superRefine((v, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    for (const it of items) {
      const a = v.answers[it.id] ?? { value: "", note: "" };
      if (a.value === "") {
        if (it.required) issue(["answers", it.id, "value"], it.itemType === "text" ? "Nhập nội dung" : it.itemType === "number" ? "Nhập số" : "Chọn một mức");
        continue;
      }
      if (it.itemType === "checkbox" && a.value !== "ok" && a.value !== "not_ok") issue(["answers", it.id, "value"], "Chọn Đạt hoặc Không đạt");
      if (it.itemType === "checkbox" && a.value === "not_ok" && a.note.length < 5) issue(["answers", it.id, "note"], "Ghi rõ chỗ chưa đạt (ít nhất 5 ký tự)");
      if (it.itemType === "number" && !/^\d{1,6}$/.test(a.value)) issue(["answers", it.id, "value"], "Nhập số nguyên từ 0");
      if (it.itemType === "rating" && !/^[1-5]$/.test(a.value)) issue(["answers", it.id, "value"], "Chọn mức từ 1 đến 5");
    }
    const at = new Map(v.backlog.map((b, i) => [b.actionItemId, i]));
    backlogIds.forEach((id, i) => {
      const k = at.get(id);
      const b = k === undefined ? undefined : v.backlog[k];
      if (!b || b.decision === "") issue(["backlog", k ?? i, "decision"], "Chọn Đã xử lý xong hoặc Chuyển tuần sau");
      else if (b.note.length < 5) issue(["backlog", k!, "note"], b.decision === "done" ? "Ghi kết quả xử lý (ít nhất 5 ký tự)" : "Ghi lý do chuyển tuần (ít nhất 5 ký tự)");
    });
  });
}

export const weeklyReviewSchema = z.object({
  decision: z.enum(["approve", "return"], { error: "Chọn Duyệt hoặc Trả lại" }),
  note: z.string().trim().max(1000, "Nhận xét tối đa 1000 ký tự"),
}).superRefine((v, ctx) => {
  if (v.decision === "return" && v.note.length < 5) ctx.addIssue({ code: "custom", path: ["note"], message: "Ghi rõ chỗ cần sửa (ít nhất 5 ký tự)" });
});

export const weeklyTemplateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên mẫu").max(120, "Tên mẫu tối đa 120 ký tự"),
  items: z.array(z.object({
    itemType: z.enum(["checkbox", "text", "number", "rating"], { error: "Chọn kiểu trả lời" }),
    content: z.string().trim().min(3, "Nhập nội dung mục").max(300, "Nội dung tối đa 300 ký tự"),
    required: z.boolean(),
  })).min(1, "Mẫu cần ít nhất 1 mục").max(30, "Mẫu tối đa 30 mục"),
});

export const WEEKLY_FORM_SCHEMAS = { weeklyReview: weeklyReviewSchema } as const;
