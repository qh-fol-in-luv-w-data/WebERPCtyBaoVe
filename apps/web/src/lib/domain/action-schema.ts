import { z } from "zod";
import { isRealDate } from "./time";

export const requiredDate = (message: string) => z.string().min(1, message).refine(isRealDate, "Ngày không hợp lệ");

export const actionItemSchema = z.object({
  title: z.string().trim().min(5, "Ghi nội dung việc (ít nhất 5 ký tự)").max(150, "Nội dung việc tối đa 150 ký tự"),
  description: z.string().trim().max(1000, "Mô tả tối đa 1000 ký tự"),
  assigneeUserId: z.string().min(1, "Chọn người xử lý"),
  dueDate: requiredDate("Chọn hạn xử lý"),
});
export const manualActionItemSchema = actionItemSchema.extend({ siteId: z.string().min(1, "Chọn mục tiêu") });

export const actionStatusSchema = z.object({
  status: z.enum(["open", "in_progress", "pending_confirm", "done", "cancelled"], { error: "Chọn trạng thái" }),
  resolution: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"),
}).superRefine((v, ctx) => {
  if ((v.status === "done" || v.status === "pending_confirm") && v.resolution.length < 5) ctx.addIssue({ code: "custom", path: ["resolution"], message: "Ghi kết quả xử lý (ít nhất 5 ký tự)" });
  if (v.status === "cancelled" && v.resolution.length === 0) ctx.addIssue({ code: "custom", path: ["resolution"], message: "Ghi lý do hủy việc" });
});
/** Việc đang Chờ xác nhận: xác nhận không cần ghi gì, trả lại hoặc hủy phải có lý do */
export const actionReviewSchema = z.object({
  status: z.enum(["done", "in_progress", "cancelled"], { error: "Chọn xác nhận hay trả lại" }),
  resolution: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"),
}).superRefine((v, ctx) => {
  if (v.status !== "done" && v.resolution.length < 5) ctx.addIssue({ code: "custom", path: ["resolution"], message: v.status === "cancelled" ? "Ghi lý do hủy việc (ít nhất 5 ký tự)" : "Ghi lý do trả lại (ít nhất 5 ký tự)" });
});
export const reassignSchema = z.object({ assigneeUserId: z.string().min(1, "Chọn người xử lý"), dueDate: requiredDate("Chọn hạn xử lý") });

/** Form trong hộp thoại Hoàn thành / Hủy việc chỉ có ô resolution; trạng thái do nút quyết định */
export const actionDoneSchema = z.object({ resolution: z.string().trim().min(5, "Ghi kết quả xử lý (ít nhất 5 ký tự)").max(1000, "Nội dung tối đa 1000 ký tự") });
export const actionCancelSchema = z.object({ resolution: z.string().trim().min(1, "Ghi lý do hủy việc").max(1000, "Nội dung tối đa 1000 ký tự") });

export const actionReturnSchema = z.object({ resolution: z.string().trim().min(5, "Ghi lý do trả lại (ít nhất 5 ký tự)").max(1000, "Nội dung tối đa 1000 ký tự") });

export const ACTION_FORM_SCHEMAS = {
  actionItem: actionItemSchema, manualActionItem: manualActionItemSchema, actionDone: actionDoneSchema, actionCancel: actionCancelSchema, actionReturn: actionReturnSchema, reassign: reassignSchema,
} as const;
