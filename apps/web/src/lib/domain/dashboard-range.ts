/** Khoảng thời gian của biểu đồ tuân thủ trên trang Tổng quan (tham số URL `khoang`) – dùng chung server và client */
export const DASHBOARD_RANGES = ["hom-qua", "7-ngay", "30-ngay"] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const DEFAULT_DASHBOARD_RANGE: DashboardRange = "hom-qua";
export const DASHBOARD_RANGE_DAYS: Record<DashboardRange, number> = { "hom-qua": 1, "7-ngay": 7, "30-ngay": 30 };
export const DASHBOARD_RANGE_LABEL: Record<DashboardRange, string> = { "hom-qua": "hôm qua", "7-ngay": "7 ngày qua", "30-ngay": "30 ngày qua" };

/** Giá trị lạ, thiếu hoặc lặp tham số → mặc định hôm qua */
export function parseDashboardRange(value: unknown): DashboardRange {
  return typeof value === "string" && (DASHBOARD_RANGES as readonly string[]).includes(value) ? (value as DashboardRange) : DEFAULT_DASHBOARD_RANGE;
}
