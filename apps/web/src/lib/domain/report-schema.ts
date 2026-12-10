import { z } from "zod";

export const approveReportSchema = z.object({ note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").transform((v) => v || null) });
export const reportLinkSchema = z.object({ contactId: z.string().min(1, "Chọn người nhận") });
