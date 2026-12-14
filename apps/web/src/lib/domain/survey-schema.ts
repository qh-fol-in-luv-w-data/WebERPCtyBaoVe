import { z } from "zod";
import type { ID, SurveyQuestion } from "./types";

const int = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);

export const surveyScheduleSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên lịch gửi").max(120, "Tên lịch tối đa 120 ký tự"),
  templateId: z.string().min(1, "Chọn mẫu khảo sát"),
  triggerType: z.enum(["periodic", "project_end"], { error: "Chọn thời điểm gửi" }),
  dayOfMonth: z.union([z.literal("").transform(() => null), z.null(), int(1, 28, "Ngày gửi từ 1 đến 28")]),
  scope: z.enum(["all", "customer", "project"], { error: "Chọn phạm vi" }),
  customerId: z.string().transform((v) => v || null),
  projectId: z.string().transform((v) => v || null),
  responseDays: int(3, 30, "Hạn trả lời từ 3 đến 30 ngày"),
}).superRefine((v, ctx) => {
  if (v.triggerType === "periodic" && v.dayOfMonth === null) ctx.addIssue({ code: "custom", path: ["dayOfMonth"], message: "Chọn ngày gửi trong tháng" });
  if (v.scope === "customer" && !v.customerId) ctx.addIssue({ code: "custom", path: ["customerId"], message: "Chọn khách hàng" });
  if (v.scope === "project" && !v.projectId) ctx.addIssue({ code: "custom", path: ["projectId"], message: "Chọn dự án" });
});

export const surveyTemplateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên mẫu").max(120, "Tên mẫu tối đa 120 ký tự"),
  questions: z.array(z.object({
    questionType: z.enum(["pass_fail", "rating", "text"], { error: "Chọn kiểu trả lời" }),
    content: z.string().trim().min(5, "Nhập câu hỏi (ít nhất 5 ký tự)").max(300, "Câu hỏi tối đa 300 ký tự"),
    perSite: z.boolean(),
    required: z.boolean(),
  })).min(1, "Mẫu cần ít nhất 1 câu hỏi").max(20, "Mẫu tối đa 20 câu hỏi"),
}).superRefine((v, ctx) => {
  if (!v.questions.some((q) => q.questionType === "pass_fail" && q.required)) ctx.addIssue({ code: "custom", path: ["questions"], message: "Cần ít nhất 1 câu Đạt/Không đạt bắt buộc để tính kết quả" });
});

/** Khóa câu trả lời trong form: câu cấp dự án "sq-1", câu theo mục tiêu "sq-2__s-01" */
export function answerKey(questionId: ID, siteId: ID | null): string {
  return siteId ? `${questionId}__${siteId}` : questionId;
}

/** Form KH trả lời. value: "pass" | "fail" | "1".."5" | nội dung; "" = chưa trả lời */
export function publicSurveySchema(questions: SurveyQuestion[], siteIds: ID[]) {
  return z.object({
    answers: z.record(z.string(), z.object({ value: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"), comment: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự") })),
    generalComment: z.string().trim().max(2000, "Ý kiến tối đa 2000 ký tự"),
  }).superRefine((v, ctx) => {
    for (const q of questions) {
      for (const siteId of q.perSite ? siteIds : [null]) {
        const key = answerKey(q.id, siteId);
        const a = v.answers[key] ?? { value: "", comment: "" };
        const issue = (field: "value" | "comment", message: string) => ctx.addIssue({ code: "custom", path: ["answers", key, field], message });
        if (a.value === "") { if (q.required) issue("value", q.questionType === "text" ? "Nhập ý kiến" : "Chọn câu trả lời"); continue; }
        if (q.questionType === "pass_fail") {
          if (a.value !== "pass" && a.value !== "fail") issue("value", "Chọn Đạt hoặc Không đạt");
          if (a.value === "fail" && a.comment.length < 5) issue("comment", "Nêu vấn đề chưa đạt (ít nhất 5 ký tự)");
        }
        if (q.questionType === "rating" && !/^[1-5]$/.test(a.value)) issue("value", "Chọn mức từ 1 đến 5");
      }
    }
  });
}
export type PublicSurveyInput = { answers: Record<string, { value: string; comment: string }>; generalComment: string };

export const SURVEY_FORM_SCHEMAS = { surveySchedule: surveyScheduleSchema } as const;
