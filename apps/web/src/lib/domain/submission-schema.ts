import { z } from "zod";

const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/** Mã lỗi nghiệp vụ của API nộp tuần tra – dùng chung server và client (client chỉ coi là lỗi cuối khi mã thuộc danh sách này) */
export const SUBMIT_ERROR_CODES = [
  "FORBIDDEN", "INVALID", "SLOT_NOT_FOUND", "SLOT_DONE", "DUPLICATE_PHOTO", "TOO_EARLY", "TOO_LATE", "CLOCK_AHEAD",
  "NOTE_REQUIRED", "PHOTOS_REQUIRED", "CHECKLIST_INCOMPLETE", "PHOTO_TOO_LARGE", "REPORT_LOCKED", "CLIENT_ID_CONFLICT",
] as const;
export type SubmitErrorCode = (typeof SUBMIT_ERROR_CODES)[number];
export const isSubmitErrorCode = (code: unknown): code is SubmitErrorCode => typeof code === "string" && (SUBMIT_ERROR_CODES as readonly string[]).includes(code);

/** Chặn sớm chuỗi quá dài trước khi giải mã; vẫn cao hơn 1,5 MB nhị phân để tầng nghiệp vụ báo PHOTO_TOO_LARGE */
export const MAX_DATA_URL_CHARS = 2_300_000;

export const submissionInputSchema = z.object({
  clientId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, "Mã lượt chụp không hợp lệ"),
  slotId: z.string().min(1, "Thiếu ô tuần tra").max(160),
  capturedAt: z.string().refine((v) => ISO_WITH_OFFSET.test(v) && !Number.isNaN(Date.parse(v)), "Giờ chụp không hợp lệ"),
  photos: z.array(z.object({
    dataUrl: z.string()
      .startsWith("data:image/jpeg;base64,", "Ảnh phải là JPEG")
      .max(MAX_DATA_URL_CHARS, "Ảnh quá lớn")
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/, "Dữ liệu ảnh không hợp lệ"),
    aHash: z.string().regex(/^[0-9a-f]{16}$/, "Mã ảnh không hợp lệ"),
  })).min(1, "Cần ít nhất 1 ảnh").max(2, "Tối đa 2 ảnh"),
  answers: z.array(z.object({ itemId: z.string().max(160), result: z.enum(["safe", "unsafe"]) })).max(100, "Quá nhiều câu trả lời"),
  note: z.string().trim().max(500, "Mô tả tối đa 500 ký tự").optional().transform((v) => v || null),
});
export type SubmissionPayload = z.input<typeof submissionInputSchema>;
