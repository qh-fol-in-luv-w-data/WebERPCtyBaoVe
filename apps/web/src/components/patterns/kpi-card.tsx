import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusMark } from "./status-mark";
import type { Tone } from "./status-config";

/** Thẻ đơn (giữ cho nơi cần một số lẻ). Không còn icon góc: prop icon được bỏ qua. */
export function KpiCard({ label, value, delta, href, footnote = "so với hôm qua" }: { label: string; value: string; delta?: { value: string; direction: "up" | "down" | "flat"; good: boolean }; /** @deprecated */ icon?: LucideIcon; href?: string; footnote?: string }) {
  const DeltaIcon = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : ArrowRight;
  const body = (
    <div className="surface-frame flex h-full flex-col gap-1 p-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      <p className="tabular text-2xl font-bold">{value}</p>
      {delta && (
        <p className="flex items-center gap-1 text-xs">
          <span className={cn("inline-flex items-center gap-0.5 font-medium", delta.good ? "text-status-on-time-fg" : "text-status-missed-fg")}>
            <DeltaIcon aria-hidden className="size-3.5" />{delta.value}<span> · {delta.good ? "tốt" : "xấu"}</span>
          </span>
          <span className="text-muted-foreground">{footnote}</span>
        </p>
      )}
    </div>
  );
  return href ? <Link href={href} className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</Link> : body;
}

export interface KpiStripItem {
  /** data-testid = kpi-{id} */
  id: string; label: string; value: string;
  /** Ô chính: đúng một ô mỗi dải, số 34px, rộng 1.6 phần */
  primary?: boolean;
  /** Dòng phụ 12px từ dữ liệu đã có */
  context?: string;
  /** Dấu trạng thái đứng trước nhãn khi ô là số đếm theo trạng thái */
  tone?: Tone;
  /** Ô cần xử lý (Bỏ sót, Không an toàn): true khi giá trị > 0 → nền đỏ nhạt */
  alert?: boolean;
  href?: string;
}
export interface KpiDistributionPart { tone: Tone; label: string; count: number }

const BAR: Record<Tone, string> = {
  "on-time": "bg-status-on-time", late: "bg-status-late", missed: "bg-status-missed", unsafe: "bg-status-unsafe", "pending-sync": "bg-status-pending-sync", upcoming: "bg-status-upcoming-on",
};

function Cell({ item }: { item: KpiStripItem }) {
  const linkable = Boolean(item.href);
  const inner = (
    <>
      <span className={cn("flex items-center gap-1.5 text-xs", item.alert ? "font-medium text-danger-fg" : "text-muted-foreground")}>
        {item.tone && <StatusMark tone={item.tone} />}
        <span>{item.label}{item.alert && linkable && " · xem"}</span>
      </span>
      <span className={cn("tabular font-bold", item.primary ? "text-[34px] leading-tight" : "text-2xl", item.alert && "text-danger-fg")}>{item.value}</span>
      {item.context && <span className="text-xs text-muted-foreground">{item.context}</span>}
    </>
  );
  const cls = cn("flex h-full min-w-0 flex-col gap-1 p-4", item.alert && "bg-danger-bg");
  // Ô cảnh báo: chính link mang data-testid (cả ô là link). Ô thường có link: testid ở khung ngoài, link nằm bên trong (e2e tìm link con của kpi-*).
  if (linkable && !item.alert) {
    return <div data-testid={`kpi-${item.id}`} className="h-full"><Link href={item.href!} className={cn(cls, "outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}>{inner}</Link></div>;
  }
  return linkable
    ? <Link href={item.href!} data-testid={`kpi-${item.id}`} className={cn(cls, "outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", item.alert && "hover:bg-danger-bg")}>{inner}</Link>
    : <div data-testid={`kpi-${item.id}`} className={cls}>{inner}</div>;
}

/** Dải số liệu (spec 5.3): một khung, các ô ngăn bằng viền dọc; dưới 768px lưới 2 cột, ô chính chiếm hàng đầu. */
export function KpiStrip({ items, distribution, label }: { items: KpiStripItem[]; distribution?: KpiDistributionPart[]; label: string }) {
  const total = distribution?.reduce((n, p) => n + p.count, 0) ?? 0;
  return (
    <div role="group" aria-label={label} className="surface-frame overflow-hidden">
      {/* gap-px trên nền --border vẽ đường ngăn 1px giữa các ô, cả lưới 2 cột (< 768px) lẫn hàng ngang */}
      <div className="grid grid-cols-2 gap-px bg-border md:flex [&>*:last-child:nth-child(even)]:col-span-2">
        {items.map((i) => (
          <div key={i.id} className={cn("min-w-0 bg-card md:flex-1", i.primary && "col-span-2 md:flex-[1.6]")}><Cell item={i} /></div>
        ))}
      </div>
      {distribution && total > 0 && (
        <div role="img" data-print-keep-color aria-label={`Phân bổ lượt: ${distribution.map((p) => `${p.label} ${p.count}`).join(", ")}`} className="flex h-1.5 w-full">
          {distribution.filter((p) => p.count > 0).map((p) => <span key={p.tone} className={BAR[p.tone]} style={{ width: `${(p.count / total) * 100}%` }} />)}
        </div>
      )}
    </div>
  );
}
