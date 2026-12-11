import { CircleCheck, CircleDashed, CircleX, Clock, CloudUpload, TriangleAlert, type LucideIcon } from "lucide-react";
import type { SlotStatus } from "@/lib/domain/types";

export type Tone = "on-time" | "late" | "missed" | "unsafe" | "upcoming" | "pending-sync";
export type MarkShape = "dot" | "half" | "x" | "triangle" | "dashed-ring" | "ring";

/** icon chỉ dùng trong ô lưới tuần tra (spec 5.3: "Icon trong ô giữ nguyên"); chip dùng dấu hình */
export const SLOT_STATUS_META: Record<SlotStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  on_time: { label: "Đúng giờ", tone: "on-time", icon: CircleCheck },
  late: { label: "Trễ", tone: "late", icon: Clock },
  missed: { label: "Bỏ sót", tone: "missed", icon: CircleX },
  unsafe: { label: "Không an toàn", tone: "unsafe", icon: TriangleAlert },
  upcoming: { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed },
  pending_sync: { label: "Chờ đồng bộ", tone: "pending-sync", icon: CloudUpload },
};

export const TONE_SHAPE: Record<Tone, MarkShape> = {
  "on-time": "dot", late: "half", missed: "x", unsafe: "triangle", "pending-sync": "dashed-ring", upcoming: "ring",
};

/** Class đầy đủ (không ghép chuỗi động) để Tailwind quét được.
 *  solid: ô lưới tuần tra (nền đặc + màu icon) · mark: màu dấu hình · text: kiểu chữ của chip */
const TONE_CLASSES: Record<Tone, { solid: string; mark: string; text: string }> = {
  "on-time": { solid: "bg-status-on-time text-status-on-time-on", mark: "text-status-on-time-mark", text: "text-status-on-time-fg" },
  late: { solid: "bg-status-late text-status-late-on", mark: "text-status-late-mark", text: "text-status-late-fg" },
  missed: { solid: "bg-status-missed text-status-missed-on", mark: "text-status-missed-mark", text: "font-semibold text-status-missed-fg" },
  unsafe: { solid: "bg-status-unsafe text-status-unsafe-on hatch", mark: "text-status-unsafe-mark", text: "rounded-[4px] bg-status-unsafe-bg px-[7px] py-[2px] font-semibold text-status-unsafe-fg" },
  upcoming: { solid: "bg-transparent text-status-upcoming-on", mark: "text-status-upcoming-mark", text: "text-status-upcoming-fg" },
  "pending-sync": { solid: "bg-status-pending-sync text-status-pending-sync-on", mark: "text-status-pending-sync-mark", text: "text-status-pending-sync-fg" },
};

export function toneClasses(tone: Tone) {
  return TONE_CLASSES[tone];
}
