import type { ChipMeta } from "@/components/patterns/business-status";
import type { AttendanceMinutes, AttendanceStatus } from "@/lib/domain/types";

export const ATTENDANCE_STATUS_META: Record<AttendanceStatus, ChipMeta> = {
  open: { label: "Đang trong ca", tone: "upcoming" }, pending: { label: "Chờ duyệt công", tone: "pending-sync" }, time_approved: { label: "Chờ duyệt lương", tone: "late" },
  pay_approved: { label: "Đã duyệt lương", tone: "on-time" }, rejected: { label: "Từ chối", tone: "missed" },
};
export const METHOD_LABEL = { app: "App", commander: "Chỉ huy chấm hộ" } as const;
/** "7 giờ 30" */
export function hoursLabel(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return m === 0 ? `${h} giờ` : `${h} giờ ${String(m).padStart(2, "0")}`;
}
export const MINUTE_GROUPS: { key: keyof AttendanceMinutes; label: string }[] = [
  { key: "regular", label: "Thường" }, { key: "night", label: "Đêm" }, { key: "overtime", label: "Làm thêm" }, { key: "holiday", label: "Lễ" },
];
