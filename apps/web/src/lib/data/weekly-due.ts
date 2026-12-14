import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { ID, ISODate, ProjectSite, WeeklyReport } from "@/lib/domain/types";
import { WEEKLY_LOOKBACK, weekEnd, weeklyState, type WeeklyState } from "@/lib/domain/weekly-report";
import type { Db } from "@/lib/mock/store";

export const reportOf = (db: Db, siteId: ID, weekStart: ISODate): WeeklyReport | null => db.weeklyReports.find((r) => r.siteId === siteId && r.weekStart === weekStart) ?? null;
/** Mục tiêu có dự án chạy trong tuần */
export const projectInWeek = (db: Db, siteId: ID, w: ISODate): ProjectSite | null =>
  db.projectSites.find((p) => p.siteId === siteId && p.fromDate <= weekEnd(w) && (p.toDate === null || p.toDate >= w)) ?? null;

/** Tuần đầu tiên phải nộp: tuần tạo mẫu báo cáo đầu tiên (ngày bắt đầu dùng hệ thống). null khi chưa có mẫu. */
export function firstWeek(db: Db): ISODate | null {
  const first = db.weeklyTemplates.map((t) => t.createdAt).sort()[0];
  return first ? weekStartOf(toVnDate(new Date(first))) : null;
}

export interface OwedWeek { weekStart: ISODate; state: Extract<WeeklyState, "overdue" | "returned" | "draft" | "not_started">; report: WeeklyReport | null }

/**
 * Mọi tuần mục tiêu còn nợ báo cáo (chưa nộp hoặc bị trả lại), tuần cũ nhất trước.
 * Tính từ firstWeek và chỉ các tuần mục tiêu có dự án; tối đa 12 tuần trước tuần này.
 * Dùng chung cho Việc cần làm, thư nhắc và danh sách tuần của chỉ huy để ba nơi không lệch nhau.
 */
export function owedWeeks(db: Db, siteId: ID, now: Date): OwedWeek[] {
  const start = firstWeek(db);
  if (!start) return [];
  const current = weekStartOf(toVnDate(now));
  const out: OwedWeek[] = [];
  for (let n = WEEKLY_LOOKBACK; n >= 0; n--) {
    const weekStart = addDays(current, -7 * n);
    if (weekStart < start || !projectInWeek(db, siteId, weekStart)) continue;
    const report = reportOf(db, siteId, weekStart);
    const state = weeklyState(report, weekStart, now);
    if (state === "overdue" || state === "returned" || state === "draft" || state === "not_started") out.push({ weekStart, state, report });
  }
  return out;
}
