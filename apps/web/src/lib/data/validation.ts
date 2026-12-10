import type { ZodError } from "zod";

export const INVALID_MESSAGE = "Thông tin chưa hợp lệ. Kiểm tra các trường được đánh dấu.";

export function fieldErrorsOf(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
