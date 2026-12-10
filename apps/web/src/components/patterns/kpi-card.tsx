import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({ label, value, delta, icon: Icon, href, footnote = "so với hôm qua" }: { label: string; value: string; delta?: { value: string; direction: "up" | "down" | "flat"; good: boolean }; icon?: LucideIcon; href?: string; footnote?: string }) {
  const DeltaIcon = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : ArrowRight;
  const body = (
    <div className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-ring/40">
      <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{label}</span>{Icon && <Icon aria-hidden className="size-4" />}</div>
      <p className="text-2xl font-semibold tabular tracking-tight">{value}</p>
      {delta && (
        <p className="flex items-center gap-1 text-xs">
          <span className={cn("inline-flex items-center gap-0.5 font-medium", delta.good ? "text-status-on-time-fg" : "text-status-missed-fg")}>
            <DeltaIcon aria-hidden className="size-3.5" />{delta.value}<span className="sr-only">{delta.good ? " (tốt)" : " (xấu)"}</span>
          </span>
          <span className="text-muted-foreground">{footnote}</span>
        </p>
      )}
    </div>
  );
  return href ? <Link href={href} className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">{body}</Link> : body;
}
