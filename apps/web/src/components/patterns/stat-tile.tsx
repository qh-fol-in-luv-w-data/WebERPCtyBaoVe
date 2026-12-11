import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatTone = "default" | "warning" | "danger";
export interface StatTileData { id: string; label: string; value: React.ReactNode | null | undefined; href?: string; tone?: StatTone; hint?: string }

const SURFACE: Record<StatTone, string> = { default: "surface-frame", warning: "surface-warning", danger: "surface-danger" };
const LABEL: Record<StatTone, string> = { default: "text-muted-foreground", warning: "text-warning-fg", danger: "text-danger-fg" };

const empty = (v: StatTileData["value"]) => v === null || v === undefined || v === "";

/** Ô số liệu của trang chi tiết (spec 5.1). Không có giá trị thì không render. */
export function StatTile({ id, label, value, href, tone = "default", hint }: StatTileData) {
  if (empty(value)) return null;
  const body = (
    <>
      <span className={cn("text-xs", LABEL[tone])}>{label}</span>
      <span className="tabular truncate text-lg font-bold">{value}</span>
      {hint && <span className={cn("truncate text-xs", LABEL[tone])}>{hint}</span>}
      {href && <ArrowUpRight aria-hidden className="absolute top-3 right-3 size-4 text-muted-foreground" />}
    </>
  );
  const cls = cn("relative flex h-full min-w-0 flex-col gap-0.5 p-3 pr-8", SURFACE[tone]);
  return href
    ? <Link href={href} data-stat={id} className={cn(cls, "outline-none hover:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring")}>{body}</Link>
    : <div data-stat={id} className={cls}>{body}</div>;
}

/** Lưới 2–4 ô (4 cột, 2 cột dưới 768px). Bỏ ô không có dữ liệu, tối đa 4 ô. */
export function StatTiles({ items }: { items: StatTileData[] }) {
  const shown = items.filter((i) => !empty(i.value)).slice(0, 4);
  if (shown.length === 0) return null;
  return (
    <ul aria-label="Số liệu nhanh" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {shown.map((i) => <li key={i.id} className="min-w-0"><StatTile {...i} /></li>)}
    </ul>
  );
}
