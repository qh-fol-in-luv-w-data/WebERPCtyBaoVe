import type { ChipMeta } from "@/components/patterns/business-status";
import type { ComponentKind, FormulaStatus, PayrollStatus } from "@/lib/domain/types";

export const PAYROLL_STATUS_META: Record<PayrollStatus, ChipMeta> = {
  open: { label: "Đang mở", tone: "upcoming" }, calculated: { label: "Đã tính", tone: "pending-sync" }, locked: { label: "Đã khóa", tone: "on-time" },
};
export const FORMULA_STATUS_META: Record<FormulaStatus, ChipMeta> = {
  draft: { label: "Bản nháp", tone: "pending-sync" }, active: { label: "Đang dùng", tone: "on-time" }, retired: { label: "Ngừng dùng", tone: "missed" },
};
export const COMPONENT_KIND_LABEL: Record<ComponentKind, string> = { earning: "Thu nhập theo giờ", allowance: "Phụ cấp", deduction: "Khấu trừ" };
/** "Tháng 12/2026" */
export const periodLabel = (code: string) => `Tháng ${code.slice(5, 7)}/${code.slice(0, 4)}`;
/** Giờ dạng số thập phân, tối đa 2 chữ số: 7,5 */
export const hoursNumber = (minutes: number) => (Math.round((minutes / 60) * 100) / 100).toLocaleString("vi-VN");
