import { SLOT_STATUS_META, type Tone } from "@/components/patterns/status-config";
import type { GuardSlot } from "@/lib/data/guard";

export type ViewSlot = Omit<GuardSlot, "state"> & { state: GuardSlot["state"] | "queued" };

/** Nhãn + tone trạng thái ô dùng chung cho Hôm nay và Tuần tra (Ruling 15-18).
 *  "Đang mở" và "Quá giờ – còn ân hạn" cùng tone late (chữ phân biệt); vòng nét đứt pending-sync chỉ cho "Chờ gửi" (spec 2.1). */
export function slotChip(s: Pick<ViewSlot, "state" | "status" | "dueAt">, now: number): { label: string; tone: Tone } {
  if (s.state === "queued") return { label: "Chờ gửi", tone: "pending-sync" };
  if (s.state === "done" || s.state === "missed") { const m = SLOT_STATUS_META[s.status]; return { label: m.label, tone: m.tone }; }
  if (s.state === "upcoming") return { label: "Chưa tới giờ", tone: "upcoming" };
  return now > Date.parse(s.dueAt) ? { label: "Quá giờ – còn ân hạn", tone: "late" } : { label: "Đang mở", tone: "late" };
}
