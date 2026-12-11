import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SlotStatus } from "@/lib/domain/types";
import { SLOT_STATUS_META, toneClasses, type Tone } from "./status-config";
import { StatusMark } from "./status-mark";

type Props = ({ status: SlotStatus } | { tone: Tone; label: string; /** @deprecated Bỏ qua từ đợt 1.5: dấu hình lấy theo tone */ icon?: LucideIcon })
  & { className?: string; size?: "sm" | "md" | "lg"; detail?: string };

/** Trạng thái = dấu hình + chữ (spec 2.1). Chỉ "unsafe" là nhãn nền đặc. */
export function StatusChip(props: Props) {
  const meta = "status" in props ? SLOT_STATUS_META[props.status] : { tone: props.tone, label: props.label };
  const solid = meta.tone === "unsafe";
  return (
    <span data-slot="status-chip" data-tone={meta.tone} data-variant={solid ? "solid" : "mark"}
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", props.size === "lg" ? "text-sm" : "text-[13px]", toneClasses(meta.tone).text, props.className)}>
      {/* Nhãn đặc: tam giác cùng màu chữ trắng của nhãn (--status-unsafe-mark là màu dấu đứng riêng trên nền trang) */}
      <StatusMark tone={meta.tone} className={solid ? "text-status-unsafe-fg" : undefined} />
      <span>{meta.label}{props.detail && <span className={solid ? undefined : "text-muted-foreground"}> · {props.detail}</span>}</span>
    </span>
  );
}
