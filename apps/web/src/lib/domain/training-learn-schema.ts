import { z } from "zod";

/** Bài làm gửi lên: câu hỏi → các phương án đã chọn. Câu bỏ trống là mảng rỗng. */
export const submitAttemptSchema = z.object({ answers: z.record(z.string(), z.array(z.string()).max(20)) });
export type AttemptAnswers = z.infer<typeof submitAttemptSchema>["answers"];
