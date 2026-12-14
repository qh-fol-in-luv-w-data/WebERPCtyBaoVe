import { formatDate } from "./format";
import { addDays, vnDateTime } from "./time";
import type { ISODate, ISODateTime, WeeklyReport } from "./types";

/** Hạn nộp: giờ này của thứ Hai tuần sau (Q1) */
export const WEEKLY_DUE_HOUR = "12:00";

/** Nợ báo cáo được nhắc tối đa ngần này tuần trước tuần hiện tại */
export const WEEKLY_LOOKBACK = 12;

export type WeeklyState = "not_open" | "not_started" | "draft" | "returned" | "overdue" | "submitted" | "reviewed";

/** Chủ nhật của tuần */
export function weekEnd(weekStart: ISODate): ISODate {
  return addDays(weekStart, 6);
}

export function weeklyDueAt(weekStart: ISODate): Date {
  return vnDateTime(addDays(weekStart, 7), WEEKLY_DUE_HOUR);
}

/** Mở nộp từ 00:00 thứ Sáu của tuần */
export function weeklyOpensAt(weekStart: ISODate): Date {
  return vnDateTime(addDays(weekStart, 4), "00:00");
}

/** "Quá hạn" được tính, không lưu (Q2). Báo cáo bị trả lại đã nộp rồi nên không thành quá hạn (Q32). */
export function weeklyState(report: Pick<WeeklyReport, "status" | "returnedAt"> | null, weekStart: ISODate, now: Date): WeeklyState {
  if (report?.status === "reviewed" || report?.status === "submitted") return report.status;
  if (report?.returnedAt) return "returned";
  if (now.getTime() > weeklyDueAt(weekStart).getTime()) return "overdue";
  if (report) return "draft";
  return now.getTime() < weeklyOpensAt(weekStart).getTime() ? "not_open" : "not_started";
}

/** Số ngày nộp trễ (làm tròn lên); nộp đúng hạn = 0. Truyền lần nộp đầu tiên (firstSubmittedAt). */
export function lateDays(submittedAt: ISODateTime, weekStart: ISODate): number {
  const ms = Date.parse(submittedAt) - weeklyDueAt(weekStart).getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

/** "30/11 – 06/12/2026" */
export function weekLabel(weekStart: ISODate): string {
  return `${formatDate(weekStart).slice(0, 5)} – ${formatDate(weekEnd(weekStart))}`;
}
