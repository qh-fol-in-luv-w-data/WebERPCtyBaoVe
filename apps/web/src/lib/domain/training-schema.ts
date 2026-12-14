import { z } from "zod";
import { requiredDate } from "./action-schema";

const int = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);

export const trainingPathSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên lộ trình").max(120, "Tên lộ trình tối đa 120 ký tự"),
  description: z.string().trim().max(500, "Mô tả tối đa 500 ký tự"),
  target: z.enum(["new_hire", "periodic", "commander"], { error: "Chọn đối tượng" }),
});
export const pathCourseSchema = z.object({ courseId: z.string().min(1, "Chọn khóa học"), required: z.enum(["co", "khong"], { error: "Chọn bắt buộc hay không" }).transform((v) => v === "co") });
export const trainingCourseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}\d{2}$/, "Mã khóa gồm 2 chữ cái và 2 chữ số, ví dụ PC02"),
  name: z.string().trim().min(3, "Nhập tên khóa học").max(120, "Tên khóa tối đa 120 ký tự"),
  category: z.enum(["company", "culture", "discipline", "professional"], { error: "Chọn nhóm nội dung" }),
  description: z.string().trim().max(500, "Mô tả tối đa 500 ký tự"),
});
export const lessonSchema = z.object({
  title: z.string().trim().min(3, "Nhập tên bài").max(150, "Tên bài tối đa 150 ký tự"),
  contentType: z.enum(["text", "pdf", "video", "image"], { error: "Chọn loại nội dung" }),
  body: z.string().trim().max(10_000, "Nội dung tối đa 10.000 ký tự"),
  fileName: z.string().trim().max(200, "Tên tệp tối đa 200 ký tự"),
  minReadSeconds: int(0, 3600, "Thời gian đọc từ 0 đến 3600 giây"),
}).superRefine((v, ctx) => {
  if (v.contentType === "text" && v.body.length < 20) ctx.addIssue({ code: "custom", path: ["body"], message: "Nhập nội dung bài (ít nhất 20 ký tự)" });
  if ((v.contentType === "pdf" || v.contentType === "video") && v.fileName === "") ctx.addIssue({ code: "custom", path: ["fileName"], message: "Nhập tên tệp" });
});
export const quizSettingsSchema = z.object({
  quizType: z.enum(["test", "checklist"], { error: "Chọn loại bài kiểm tra" }),
  title: z.string().trim().min(3, "Nhập tên bài kiểm tra").max(150, "Tên tối đa 150 ký tự"),
  passScore: int(1, 100, "Điểm đạt từ 1 đến 100"),
  maxAttempts: int(1, 10, "Số lượt làm từ 1 đến 10"),
  timeLimitMin: z.union([z.literal("").transform(() => null), int(1, 180, "Thời gian từ 1 đến 180 phút, bỏ trống nếu không giới hạn")]),
  shuffleQuestions: z.enum(["co", "khong"], { error: "Chọn có xáo trộn hay không" }).transform((v) => v === "co"),
});
export const quizQuestionSchema = z.object({
  questionType: z.enum(["single", "multi", "true_false", "checklist"], { error: "Chọn dạng câu hỏi" }),
  content: z.string().trim().min(5, "Nhập câu hỏi (ít nhất 5 ký tự)").max(500, "Câu hỏi tối đa 500 ký tự"),
  points: int(1, 100, "Điểm từ 1 đến 100"),
  options: z.array(z.object({ content: z.string().trim().min(1, "Nhập phương án").max(300, "Phương án tối đa 300 ký tự"), isCorrect: z.boolean() })).max(8, "Tối đa 8 phương án"),
}).superRefine((v, ctx) => {
  const correct = v.options.filter((o) => o.isCorrect).length;
  const fail = (message: string) => ctx.addIssue({ code: "custom", path: ["options"], message });
  if (v.options.length < (v.questionType === "checklist" ? 1 : 2)) fail(v.questionType === "checklist" ? "Thêm ít nhất 1 mục" : "Thêm ít nhất 2 phương án");
  else if ((v.questionType === "single" || v.questionType === "true_false") && correct !== 1) fail("Đánh dấu đúng 1 phương án đúng");
  else if (correct === 0) fail("Đánh dấu ít nhất 1 phương án đúng");
});
export const assignTrainingSchema = z.object({
  employeeIds: z.array(z.string()).min(1, "Chọn ít nhất 1 nhân viên").max(200, "Mỗi lần giao tối đa 200 người"),
  dueDate: requiredDate("Chọn hạn hoàn thành"),
});

export const TRAINING_FORM_SCHEMAS = {
  trainingPath: trainingPathSchema, pathCourse: pathCourseSchema, trainingCourse: trainingCourseSchema, lesson: lessonSchema, quizSettings: quizSettingsSchema,
} as const;
