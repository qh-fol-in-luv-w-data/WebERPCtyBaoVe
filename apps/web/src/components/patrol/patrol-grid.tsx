import Link from "next/link";
import { StatusChip } from "@/components/patterns/status-chip";
import { StatusMark } from "@/components/patterns/status-mark";
import { SLOT_STATUS_META, toneClasses } from "@/components/patterns/status-config";
import { formatDate, formatTime } from "@/lib/domain/format";
import type { BoardCell } from "@/lib/data/patrol";
import type { SlotStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { ScrollRegion } from "@/components/ui/scroll-region";

const LEGEND: SlotStatus[] = ["on_time", "late", "missed", "unsafe", "pending_sync", "upcoming"];

/** Dữ liệu tối thiểu để vẽ lưới – SiteBoard đầy đủ cũng thỏa kiểu này. */
export interface GridBoard {
  site: { name: string };
  date: string;
  columns: string[];
  rows: { point: { id: string; name: string; code: string }; cells: (BoardCell | null)[] }[];
}

/** Dấu nhận diện trong ô lưới (spec 2.1/5.3): upcoming là chấm 6px trên nền trong suốt, pending-sync có viền nét đứt.
 *  Các trạng thái còn lại dùng nền đặc + icon như cũ. */
function cellClass(status: SlotStatus, base: string) {
  const m = SLOT_STATUS_META[status];
  return cn(base, toneClasses(m.tone).solid, status === "pending_sync" && "border-2 border-dashed border-status-pending-sync-on");
}
function CellGlyph({ status, className }: { status: SlotStatus; className: string }) {
  if (status === "upcoming") return <span aria-hidden className="size-1.5 rounded-full bg-current" />;
  const Icon = SLOT_STATUS_META[status].icon;
  return <Icon aria-hidden className={className} />;
}

export function PatrolLegend() {
  return (
    <ul aria-label="Chú giải trạng thái" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {LEGEND.map((s) => { const m = SLOT_STATUS_META[s]; return (
        <li key={s} className="flex items-center gap-1.5">
          <span aria-hidden data-print-keep-color className={cellClass(s, "grid size-4 place-items-center rounded-[4px]")}><CellGlyph status={s} className="size-3" /></span>
          {/* Spec 2.1: "Không an toàn" là nhãn đặc duy nhất, kể cả trong chú giải */}
          {m.tone === "unsafe" ? <StatusChip status={s} className="text-xs" /> : <><StatusMark tone={m.tone} />{m.label}</>}
        </li>
      ); })}
    </ul>
  );
}

export function PatrolGrid({ board, variant, hrefFor }: { board: GridBoard; variant: "admin" | "client"; hrefFor?: (slotId: string) => string }) {
  const size = variant === "admin" ? "size-7" : "size-6";
  if (board.rows.length === 0) return <p className="text-sm text-muted-foreground">Mục tiêu chưa có điểm tuần tra.</p>;
  return (
    <ScrollRegion label={`Lưới tuần tra ${board.site.name} ngày ${formatDate(board.date)}`}>
      <table className="border-separate border-spacing-1 text-xs">
        <caption className="sr-only">Lưới tuần tra {board.site.name} ngày {formatDate(board.date)}</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-[1] bg-card pr-3 text-left font-medium text-muted-foreground">Điểm tuần tra</th>
            {board.columns.map((c, i) => <th key={`${c}-${i}`} scope="col" className="w-7 text-center font-mono font-normal text-muted-foreground">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {board.rows.map((r) => (
            <tr key={r.point.id} data-point-id={r.point.id}>
              <th scope="row" className="sticky left-0 z-[1] max-w-[12rem] truncate bg-card pr-3 text-left font-medium">
                {r.point.name}<span className="block font-mono text-[10px] font-normal text-muted-foreground">{r.point.code}</span>
              </th>
              {r.cells.map((c, i) => {
                if (!c) return <td key={i} aria-hidden className={size} />;
                const m = SLOT_STATUS_META[c.status];
                const label = `${r.point.name} ${formatTime(c.opensAt)}–${formatTime(c.dueAt)}: ${m.label}`;
                const cls = cellClass(c.status, cn("grid place-items-center rounded-[4px] transition-transform", size));
                const icon = <CellGlyph status={c.status} className="size-3.5" />;
                return (
                  <td key={c.slotId} className="p-0">
                    {variant === "admin" && hrefFor ? (
                      <Link href={hrefFor(c.slotId)} scroll={false} data-slot-id={c.slotId} data-status={c.status} aria-label={label} title={label}
                        className={cn(cls, "hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}>{icon}</Link>
                    ) : (
                      <span data-slot-id={c.slotId} data-status={c.status} role="img" aria-label={label} title={label} className={cls}>{icon}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
