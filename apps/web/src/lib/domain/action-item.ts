import type { ActionItem, ActionSource, ActionStatus, AppUser, ID, ISODate, WeeklyReport } from "./types";

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = { open: "Mở", in_progress: "Đang xử lý", done: "Xong", cancelled: "Đã hủy" };
export const ACTION_SOURCE_LABEL: Record<ActionSource, string> = { incident: "Sự cố", weekly_report: "Báo cáo tuần", survey: "Khảo sát", manual: "Giao trực tiếp" };

export function isActive(item: Pick<ActionItem, "status">): boolean {
  return item.status === "open" || item.status === "in_progress";
}

export function isOverdue(item: Pick<ActionItem, "status" | "dueDate">, today: ISODate): boolean {
  return isActive(item) && item.dueDate < today;
}

export type ActionRight = "manage" | "update";
const TRANSITIONS: Record<ActionRight, Record<ActionStatus, ActionStatus[]>> = {
  manage: { open: ["in_progress", "done", "cancelled"], in_progress: ["open", "done", "cancelled"], done: ["open"], cancelled: ["open"] },
  update: { open: ["in_progress", "done"], in_progress: ["done"], done: [], cancelled: [] },
};
export function allowedTransitions(from: ActionStatus, right: ActionRight): ActionStatus[] {
  return TRANSITIONS[right][from];
}

export function actionCode(n: number): string {
  return `VX-${String(n).padStart(4, "0")}`;
}

/** Số tuần việc này đã bị chuyển: số báo cáo đã nộp có quyết định "carry" cho việc (Q3) */
export function carriedWeeks(itemId: ID, reports: Pick<WeeklyReport, "status" | "backlog">[]): number {
  return reports.filter((r) => r.status !== "draft" && r.backlog.some((b) => b.actionItemId === itemId && b.decision === "carry")).length;
}

/** Người nhận mặc định (Q20). Luôn trả về một tài khoản (quản trị là chốt cuối). */
export function pickDefaultAssignee(input: { users: AppUser[]; siteId: ID; siteBranchId: ID; customerBranchId: ID }): ID {
  const { users } = input;
  const managerOf = (branchId: ID) => users.find((u) => u.role === "branch_manager" && u.scope.type === "branch" && u.scope.branchId === branchId);
  const found = users.find((u) => u.role === "site_commander" && u.scope.type === "site" && u.scope.siteId === input.siteId)
    ?? managerOf(input.siteBranchId) ?? managerOf(input.customerBranchId) ?? users.find((u) => u.role === "admin");
  if (!found) throw new Error("Không có tài khoản nhận việc");
  return found.id;
}
