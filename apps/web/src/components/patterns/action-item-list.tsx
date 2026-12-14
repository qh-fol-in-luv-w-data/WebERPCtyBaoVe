import Link from "next/link";
import type { ActionItemRow } from "@/lib/data/action-items";
import { formatDate } from "@/lib/domain/format";
import { ActionItemControls } from "./action-item-controls";
import { ACTION_STATUS_META, OVERDUE_META } from "./business-status";
import { StatusChip } from "./status-chip";

/** Danh sách việc nhúng trong trang chi tiết (sự cố, báo cáo tuần, phản hồi khảo sát) */
export function ActionItemList({ items, empty, showSource, showSite }: { items: ActionItemRow[]; empty: string; showSource?: boolean; showSite?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="surface-frame divide-y">
      {items.map((it) => (
        <li key={it.id} data-testid={`viec-${it.code}`} className="flex flex-wrap items-start justify-between gap-3 p-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-medium"><span className="mr-2 font-mono text-xs text-muted-foreground">{it.code}</span>{it.title}</p>
            {it.description && <p className="text-[13px] text-muted-foreground">{it.description}</p>}
            <p className="text-[13px] text-muted-foreground">{showSite && `${it.siteName} · `}{it.assigneeName} · Hạn {formatDate(it.dueDate)}
              {showSource && <> · {it.sourceHref ? <Link className="text-accent-foreground underline" href={it.sourceHref}>{it.sourceLabel}</Link> : it.sourceLabel}</>}</p>
            {it.resolution && <p className="text-[13px]"><span className="text-muted-foreground">Kết quả: </span><span>{it.resolution}</span></p>}
            {it.returnNote && <p className="text-[13px] text-warning-fg">Quản lý trả lại: {it.returnNote}</p>}
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {it.carriedWeeks > 0 && <span className="text-[13px] text-warning-fg">Tồn {it.carriedWeeks} tuần</span>}
              {it.overdue && <StatusChip {...OVERDUE_META} />}
              <StatusChip {...ACTION_STATUS_META[it.status]} />
            </div>
            <ActionItemControls item={it} />
          </div>
        </li>
      ))}
    </ul>
  );
}
