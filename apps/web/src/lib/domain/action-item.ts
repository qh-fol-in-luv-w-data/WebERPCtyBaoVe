import type { ActionItem, ActionSource, ActionStatus, AppUser, ID, ISODate, WeeklyReport } from "./types";

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = { open: "Mở", in_progress: "Đang xử lý", pending_confirm: "Chờ xác nhận", done: "Xong", cancelled: "Đã hủy" };
export const ACTION_SOURCE_LABEL: Record<ActionSource, string> = { incident: "Sự cố", weekly_report: "Báo cáo tuần", survey: "Khảo sát", manual: "Giao trực tiếp" };

/** Còn phải theo dõi, gồm cả việc chờ xác nhận */
export function isActive(item: Pick<ActionItem, "status">): boolean {
  return item.status !== "done" && item.status !== "cancelled";
}

export function isOverdue(item: Pick<ActionItem, "status" | "dueDate">, today: ISODate): boolean {
  return isActive(item) && item.dueDate < today;
}

export type ActionRight = "manage" | "update";
type Transitions = Record<ActionRight, Record<ActionStatus, ActionStatus[]>>;
const TRANSITIONS: Transitions = {
  manage: { open: ["in_progress", "done", "cancelled"], in_progress: ["open", "done", "cancelled"], pending_confirm: [], done: ["open"], cancelled: ["open"] },
  update: { open: ["in_progress", "done"], in_progress: ["done"], pending_confirm: [], done: [], cancelled: [] },
};
/** Việc từ câu "Không đạt" của khách hàng: báo xong trước, quản lý xác nhận sau */
const SURVEY_TRANSITIONS: Transitions = {
  manage: { open: ["in_progress", "pending_confirm", "cancelled"], in_progress: ["open", "pending_confirm", "cancelled"], pending_confirm: ["done", "in_progress", "cancelled"], done: ["open"], cancelled: ["open"] },
  update: { open: ["in_progress", "pending_confirm"], in_progress: ["pending_confirm"], pending_confirm: [], done: [], cancelled: [] },
};
export function allowedTransitions(from: ActionStatus, right: ActionRight, source: ActionSource): ActionStatus[] {
  return (source === "survey" ? SURVEY_TRANSITIONS : TRANSITIONS)[right][from];
}
/** Trạng thái khi người được giao báo làm xong */
export function reportDoneStatus(source: ActionSource): "done" | "pending_confirm" {
  return source === "survey" ? "pending_confirm" : "done";
}

export function actionCode(n: number): string {
  return `VX-${String(n).padStart(4, "0")}`;
}

/** Số tuần việc này đã bị chuyển: số báo cáo đã nộp có quyết định "carry" cho việc (Q3) */
export function carriedWeeks(itemId: ID, reports: Pick<WeeklyReport, "status" | "backlog">[]): number {
  return reports.filter((r) => r.status !== "draft" && r.backlog.some((b) => b.actionItemId === itemId && b.decision === "carry")).length;
}

/** Người nhận mặc định (Q20): chỉ huy mục tiêu → quản lý chi nhánh của mục tiêu → quản trị. Chỉ chọn người xem được việc của mục tiêu đó. */
export function pickDefaultAssignee(input: { users: AppUser[]; siteId: ID; siteBranchId: ID }): ID {
  const active = input.users.filter((u) => u.status === "active");
  const found = active.find((u) => u.role === "site_commander" && u.scope.type === "site" && u.scope.siteId === input.siteId)
    ?? active.find((u) => u.role === "branch_manager" && u.scope.type === "branch" && u.scope.branchId === input.siteBranchId)
    ?? active.find((u) => u.role === "admin");
  if (!found) throw new Error("Không có tài khoản nhận việc");
  return found.id;
}
