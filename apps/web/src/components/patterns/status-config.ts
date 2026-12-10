import { CircleCheck, CircleDashed, CircleX, Clock, CloudUpload, TriangleAlert, type LucideIcon } from "lucide-react";
import type { SlotStatus } from "@/lib/domain/types";

export type Tone = "on-time" | "late" | "missed" | "unsafe" | "upcoming" | "pending-sync";

export const SLOT_STATUS_META: Record<SlotStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  on_time: { label: "Đúng giờ", tone: "on-time", icon: CircleCheck },
  late: { label: "Trễ", tone: "late", icon: Clock },
  missed: { label: "Bỏ sót", tone: "missed", icon: CircleX },
  unsafe: { label: "Không an toàn", tone: "unsafe", icon: TriangleAlert },
  upcoming: { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed },
  pending_sync: { label: "Chờ đồng bộ", tone: "pending-sync", icon: CloudUpload },
};

/** Class đầy đủ (không ghép chuỗi động) để Tailwind quét được */
const TONE_CLASSES: Record<Tone, { chip: string; solid: string }> = {
  "on-time": { chip: "bg-status-on-time-bg text-status-on-time-fg border-transparent", solid: "bg-status-on-time text-status-on-time-on" },
  late: { chip: "bg-status-late-bg text-status-late-fg border-transparent", solid: "bg-status-late text-status-late-on" },
  missed: { chip: "bg-status-missed-bg text-status-missed-fg border-transparent", solid: "bg-status-missed text-status-missed-on" },
  unsafe: { chip: "bg-status-unsafe-bg text-status-unsafe-fg border-transparent hatch", solid: "bg-status-unsafe text-status-unsafe-on hatch" },
  upcoming: { chip: "bg-status-upcoming-bg text-status-upcoming-fg border-dashed border-border", solid: "bg-status-upcoming text-status-upcoming-on border border-dashed border-border" },
  "pending-sync": { chip: "bg-status-pending-sync-bg text-status-pending-sync-fg border-dotted border-status-pending-sync", solid: "bg-status-pending-sync text-status-pending-sync-on border-2 border-dotted border-status-pending-sync-on/60" },
};

export function toneClasses(tone: Tone) {
  return TONE_CLASSES[tone];
}
