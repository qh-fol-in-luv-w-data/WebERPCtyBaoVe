import type { ChipMeta } from "@/components/patterns/business-status";
import type { RosterIssue } from "@/lib/domain/shift";
import type { AssignmentStatus, RequestStatus, RosterStatus, SwapStatus } from "@/lib/domain/types";

export const ROSTER_STATUS_META: Record<RosterStatus | "none", ChipMeta> = {
  none: { label: "Chưa lập", tone: "late" }, draft: { label: "Nháp", tone: "pending-sync" }, published: { label: "Đã công bố", tone: "on-time" },
};
export const ASSIGNMENT_STATUS_META: Record<AssignmentStatus, ChipMeta> = {
  planned: { label: "Đã xếp", tone: "on-time" }, absent: { label: "Vắng, chưa có người thay", tone: "missed" }, replaced: { label: "Đã có người thay", tone: "upcoming" },
};
export const REQUEST_STATUS_META: Record<RequestStatus, ChipMeta> = {
  pending: { label: "Chờ duyệt", tone: "pending-sync" }, approved: { label: "Đã duyệt", tone: "on-time" }, rejected: { label: "Từ chối", tone: "missed" }, cancelled: { label: "Đã hủy", tone: "upcoming" },
};
export const SWAP_STATUS_META: Record<SwapStatus, ChipMeta> = {
  pending: { label: "Chờ người nhận", tone: "late" }, accepted: { label: "Chờ duyệt", tone: "pending-sync" }, approved: { label: "Đã duyệt", tone: "on-time" },
  rejected: { label: "Từ chối", tone: "missed" }, cancelled: { label: "Đã hủy", tone: "upcoming" },
};
export const SOURCE_LABEL = { manual: "", copied: "", replacement: "Thay ca", swap: "Đổi ca", auto: "Tự động" } as const;

const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
/** "T2 14/12" */
export function dayLabel(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return `${DOW[dow]} ${date.slice(8, 10)}/${date.slice(5, 7)}`;
}
export const DOW_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: DOW[d]! }));
/** "14/12 – 20/12/2026" */
export function weekRangeLabel(weekStart: string): string {
  const end = new Date(`${weekStart}T00:00:00Z`); end.setUTCDate(end.getUTCDate() + 6);
  const e = end.toISOString().slice(0, 10);
  return `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)} – ${e.slice(8, 10)}/${e.slice(5, 7)}/${e.slice(0, 4)}`;
}
export const cellDomId = (employeeId: string, date: string) => `o-lich-${employeeId}-${date}`;
export const gapCellDomId = (date: string) => `o-lich-trong-${date}`;
/** Ô của lịch mà một lỗi nói tới: ô "Ca trống" khi thiếu người, ô nhân viên × ngày với lỗi khác. null khi lỗi không gắn với ô nào của tuần. */
export function issueCellId(issue: RosterIssue, days: readonly string[], shifts: readonly { id: string; employeeId: string; shiftDate: string }[]): string | null {
  if (!issue.employeeId) return issue.date && days.includes(issue.date) ? gapCellDomId(issue.date) : null;
  const date = issue.date && days.includes(issue.date) ? issue.date : shifts.find((s) => issue.shiftIds.includes(s.id) && days.includes(s.shiftDate))?.shiftDate;
  return date ? cellDomId(issue.employeeId, date) : null;
}
export const issueDomId = (index: number) => `loi-lich-${index}`;
