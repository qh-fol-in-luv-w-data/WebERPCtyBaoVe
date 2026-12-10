import { z } from "zod";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export function windowMinutes(start: string, end: string): number {
  const d = (toMin(end) - toMin(start) + 1440) % 1440;
  return d === 0 ? 1440 : d;
}

export const patrolPointSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên điểm tuần tra").max(80, "Tên tối đa 80 ký tự"),
  instruction: z.string().trim().min(1, "Nhập hướng dẫn tại điểm").max(300, "Hướng dẫn tối đa 300 ký tự"),
});

const intIn = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);

export const patrolScheduleSchema = z
  .object({
    patrolPointId: z.string().min(1, "Chọn điểm tuần tra"),
    daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Chọn ít nhất một ngày"),
    windowStart: z.string().regex(HHMM, "Giờ bắt đầu dạng HH:mm"),
    windowEnd: z.string().regex(HHMM, "Giờ kết thúc dạng HH:mm"),
    intervalMinutes: intIn(15, 240, "Chu kỳ từ 15 đến 240 phút"),
    graceMinutes: intIn(0, 60, "Ân hạn từ 0 đến 60 phút"),
    minPhotos: intIn(1, 2, "Số ảnh tối thiểu là 1 hoặc 2"),
    checklistTemplateId: z.string().min(1, "Chọn checklist"),
    effectiveFrom: z.string().regex(DATE_RE, "Chọn ngày bắt đầu hiệu lực"),
    effectiveTo: z.string().refine((v) => v === "" || DATE_RE.test(v), "Ngày không hợp lệ").transform((v) => v || null),
  })
  .superRefine((v, ctx) => {
    if (v.windowStart === v.windowEnd) ctx.addIssue({ code: "custom", path: ["windowEnd"], message: "Giờ kết thúc phải khác giờ bắt đầu" });
    else if (v.intervalMinutes > windowMinutes(v.windowStart, v.windowEnd)) ctx.addIssue({ code: "custom", path: ["intervalMinutes"], message: "Chu kỳ dài hơn cửa sổ giờ" });
    if (v.effectiveTo && v.effectiveTo < v.effectiveFrom) ctx.addIssue({ code: "custom", path: ["effectiveTo"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
  });
