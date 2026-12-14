import type { ID, Incident } from "./types";

/** Loại sự cố để chọn khi báo. "Không an toàn khi tuần tra" là loại app tự ghi khi bảo vệ chọn Không an toàn. */
export const INCIDENT_TYPES = [
  "Mất trộm, mất tài sản", "Cháy nổ, chập điện", "Xâm nhập trái phép", "Gây rối, xô xát", "Tai nạn, thương tích", "Hư hỏng thiết bị", "Không an toàn khi tuần tra", "Khác",
] as const;

/** "inc-12" → "SC-12" */
export function incidentCode(id: ID): string {
  return `SC-${id.replace(/^inc-/, "")}`;
}

/** Hạn xử lý của việc tự sinh từ sự cố, tính từ ngày ghi nhận (Q5) */
export const INCIDENT_DUE_DAYS: Record<Incident["severity"], number> = { high: 1, medium: 3, low: 7 };
