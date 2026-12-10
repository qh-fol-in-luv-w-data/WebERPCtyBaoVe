import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SlotStatus } from "@/lib/domain/types";
import { SLOT_STATUS_META, toneClasses, type Tone } from "./status-config";

type Props = ({ status: SlotStatus } | { tone: Tone; label: string; icon?: LucideIcon }) & { className?: string; size?: "sm" | "md" };

export function StatusChip(props: Props) {
  const meta = "status" in props ? SLOT_STATUS_META[props.status] : { tone: props.tone, label: props.label, icon: props.icon };
  const Icon = meta.icon;
  return (
    <span data-tone={meta.tone}
      className={cn("inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap", props.size === "sm" ? "px-1.5 py-0.5 text-xs" : "px-2 py-0.5 text-sm", toneClasses(meta.tone).chip, props.className)}>
      {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      {meta.label}
    </span>
  );
}
