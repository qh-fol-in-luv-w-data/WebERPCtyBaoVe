import Link from "next/link";
import { ActionItemControls } from "@/components/patterns/action-item-controls";
import { OVERDUE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ActionItemRow } from "@/lib/data/action-items";
import { ACTION_STATUS_LABEL } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";

const DONE_WINDOW_MS = 7 * 86_400_000;

/** Board 4 cột, không kéo thả: chuyển trạng thái bằng nút trên thẻ (Q6) */
export function ActionBoard({ items, now }: { items: ActionItemRow[]; now: string }) {
  const from = Date.parse(now) - DONE_WINDOW_MS;
  const columns = [
    { status: "open" as const, items: items.filter((i) => i.status === "open") },
    { status: "in_progress" as const, items: items.filter((i) => i.status === "in_progress") },
    { status: "pending_confirm" as const, hint: "Từ khảo sát", items: items.filter((i) => i.status === "pending_confirm") },
    { status: "done" as const, hint: "7 ngày gần nhất", items: items.filter((i) => i.status === "done" && i.closedAt !== null && Date.parse(i.closedAt) >= from) },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {columns.map((c) => (
        <section key={c.status} aria-labelledby={`cot-${c.status}`} className="min-w-0 space-y-2 rounded-lg bg-muted/50 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id={`cot-${c.status}`} className="text-sm font-semibold">{`${ACTION_STATUS_LABEL[c.status]} (${c.items.length})`}</h2>
            {c.hint && <span className="text-xs text-muted-foreground">{c.hint}</span>}
          </div>
          {c.items.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Không có việc.</p> : (
            <ul className="space-y-2">
              {c.items.map((it) => (
                <li key={it.id} data-testid={`the-${it.code}`} className="surface-frame space-y-2 bg-card p-3">
                  <p className="text-sm font-medium">{it.title}</p>
                  <p className="text-[13px] text-muted-foreground"><span className="font-mono text-xs">{it.code}</span> · {it.siteName}</p>
                  <p className="text-[13px] text-muted-foreground">{it.assigneeName} · Hạn {formatDate(it.dueDate)}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                    {it.overdue && <StatusChip {...OVERDUE_META} />}
                    {it.carriedWeeks > 0 && <span className="text-warning-fg">Tồn {it.carriedWeeks} tuần</span>}
                    {it.sourceHref ? <Link className="text-accent-foreground underline" href={it.sourceHref}>{it.sourceLabel}</Link> : <span className="text-muted-foreground">{it.sourceLabel}</span>}
                  </div>
                  {it.status === "pending_confirm" && it.resolution && <p className="text-[13px]">Kết quả: {it.resolution}</p>}
                  {it.returnNote && <p className="text-[13px] text-warning-fg">Quản lý trả lại: {it.returnNote}</p>}
                  <ActionItemControls item={it} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
