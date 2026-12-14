import { ACTION_STATUS_LABEL } from "@/lib/domain/action-item";
import type { ActionStatus, CourseStatus, Customer, EnrollmentStatus, Incident, Project } from "@/lib/domain/types";
import type { WeeklyState } from "@/lib/domain/weekly-report";
import type { Tone } from "./status-config";

/** Nhãn + tone cho StatusChip của các đối tượng Đợt 2. "unsafe" (nhãn đặc) chỉ dành cho mức nghiêm trọng. */
export interface ChipMeta { label: string; tone: Tone }

export const ACTION_STATUS_META: Record<ActionStatus, ChipMeta> = {
  open: { label: ACTION_STATUS_LABEL.open, tone: "upcoming" }, in_progress: { label: ACTION_STATUS_LABEL.in_progress, tone: "pending-sync" },
  pending_confirm: { label: ACTION_STATUS_LABEL.pending_confirm, tone: "late" },
  done: { label: ACTION_STATUS_LABEL.done, tone: "on-time" }, cancelled: { label: ACTION_STATUS_LABEL.cancelled, tone: "upcoming" },
};
export const OVERDUE_META: ChipMeta = { label: "Quá hạn", tone: "missed" };
export const INCIDENT_STATUS_META: Record<Incident["status"], ChipMeta> = {
  open: { label: "Mới", tone: "late" }, in_progress: { label: "Đang xử lý", tone: "pending-sync" }, resolved: { label: "Đã xử lý", tone: "on-time" },
};
export const SEVERITY_META: Record<Incident["severity"], ChipMeta> = {
  low: { label: "Thấp", tone: "upcoming" }, medium: { label: "Trung bình", tone: "late" }, high: { label: "Cao", tone: "unsafe" },
};
export const WEEKLY_STATE_META: Record<WeeklyState, ChipMeta> = {
  not_open: { label: "Chưa mở", tone: "upcoming" }, not_started: { label: "Chưa nộp", tone: "late" }, draft: { label: "Nháp", tone: "late" }, returned: { label: "Trả lại", tone: "late" },
  overdue: { label: "Quá hạn", tone: "missed" }, submitted: { label: "Chờ duyệt", tone: "pending-sync" }, reviewed: { label: "Đã duyệt", tone: "on-time" },
};
export const ENROLLMENT_STATUS_META: Record<EnrollmentStatus, ChipMeta> = {
  assigned: { label: "Chưa học", tone: "upcoming" }, in_progress: { label: "Đang học", tone: "pending-sync" },
  passed: { label: "Đạt", tone: "on-time" }, failed: { label: "Chưa đạt", tone: "missed" },
};
export const COURSE_STATUS_META: Record<CourseStatus, ChipMeta> = {
  draft: { label: "Đang soạn", tone: "upcoming" }, published: { label: "Đã phát hành", tone: "on-time" }, archived: { label: "Đã lưu trữ", tone: "upcoming" },
};
export type InvitationState = "sent" | "answered" | "expired" | "revoked";
export const INVITATION_STATE_META: Record<InvitationState, ChipMeta> = {
  sent: { label: "Chờ trả lời", tone: "pending-sync" }, answered: { label: "Đã trả lời", tone: "on-time" }, expired: { label: "Hết hạn", tone: "missed" }, revoked: { label: "Đã thu hồi", tone: "upcoming" },
};
export const PASS_META: Record<"pass" | "fail", ChipMeta> = { pass: { label: "Đạt", tone: "on-time" }, fail: { label: "Không đạt", tone: "missed" } };
export const PROJECT_STATUS_META: Record<Project["status"], ChipMeta> = {
  planned: { label: "Sắp triển khai", tone: "upcoming" }, active: { label: "Đang chạy", tone: "on-time" }, ended: { label: "Đã kết thúc", tone: "upcoming" },
};
export const CUSTOMER_STATUS_META: Record<Customer["status"], ChipMeta> = { active: { label: "Đang hợp tác", tone: "on-time" }, inactive: { label: "Ngừng hợp tác", tone: "upcoming" } };
