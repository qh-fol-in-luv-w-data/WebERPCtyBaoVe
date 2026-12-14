import { z } from "zod";
import { requiredDate } from "./action-schema";

export const MAX_ATTACHMENTS = 5;
const optionalText = (max: number) => z.string().trim().max(max, `Nội dung tối đa ${max} ký tự`);

export const incidentReportSchema = z.object({
  siteId: z.string().min(1, "Chọn mục tiêu"),
  patrolPointId: z.string(), // "" = không thuộc điểm tuần tra nào
  incidentType: z.string().min(1, "Chọn loại sự cố"),
  severity: z.enum(["low", "medium", "high"], { error: "Chọn mức độ" }),
  occurredDate: requiredDate("Chọn ngày xảy ra"),
  occurredTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ xảy ra dạng giờ:phút, ví dụ 21:15"),
  narrative: z.string().trim().min(10, "Mô tả diễn biến (ít nhất 10 ký tự)").max(4000, "Diễn biến tối đa 4000 ký tự"),
  personsInvolved: optionalText(1000),
  witnesses: optionalText(1000),
  damage: optionalText(1000),
  actionsTaken: optionalText(2000),
  authoritiesNotified: optionalText(500),
  attachments: z.array(z.string().trim().min(1).max(200)).max(MAX_ATTACHMENTS, `Đính kèm tối đa ${MAX_ATTACHMENTS} tệp`),
});
export type IncidentReportInput = z.infer<typeof incidentReportSchema>;

export const resolveIncidentSchema = z.object({ resolution: z.string().trim().min(5, "Ghi kết quả xử lý sự cố (ít nhất 5 ký tự)").max(2000, "Nội dung tối đa 2000 ký tự") });

export const INCIDENT_FORM_SCHEMAS = { incidentReport: incidentReportSchema, resolveIncident: resolveIncidentSchema } as const;
