import Link from "next/link";
import { StatusChip } from "@/components/patterns/status-chip";
import type { BoardException } from "@/lib/data/patrol";

export function ExceptionList({ items, hrefFor }: { items: BoardException[]; hrefFor: (slotId: string) => string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Không có ngoại lệ.</p>;
  return (
    <ul className="surface-frame divide-y overflow-hidden">
      {items.map((x) => (
        <li key={x.slotId}>
          <Link href={hrefFor(x.slotId)} scroll={false} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <span className="min-w-0"><span className="block truncate font-medium">{x.pointName}</span><span className="block truncate text-xs text-muted-foreground">{x.siteName} · {x.window}</span></span>
            <StatusChip size="sm" status={x.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
