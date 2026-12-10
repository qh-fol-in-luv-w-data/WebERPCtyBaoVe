import Link from "next/link";
import { StatusChip } from "@/components/patterns/status-chip";
import type { BoardException } from "@/lib/data/patrol";

export function ExceptionList({ items, hrefFor }: { items: BoardException[]; hrefFor: (slotId: string) => string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Không có ngoại lệ.</p>;
  return (
    <ul className="divide-y">
      {items.map((x) => (
        <li key={x.slotId}>
          <Link href={hrefFor(x.slotId)} scroll={false} className="flex items-start justify-between gap-2 py-2 text-sm hover:bg-muted/50">
            <span className="min-w-0"><span className="block truncate font-medium">{x.pointName}</span><span className="block truncate text-xs text-muted-foreground">{x.siteName} · {x.window}</span></span>
            <StatusChip size="sm" status={x.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
