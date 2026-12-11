import { formatDateTime } from "@/lib/domain/format";
import type { AuditEntry, ID } from "@/lib/domain/types";

export function ActivityTimeline({ entries, users }: { entries: AuditEntry[]; users: Record<ID, string> }) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">Chưa có hoạt động nào được ghi lại.</p>;
  return (
    <ol className="relative space-y-4 border-l pl-4">
      {entries.map((e) => (
        <li key={e.id} className="relative">
          <span aria-hidden className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-primary" />
          <p className="text-[13px] font-medium">{e.summary}</p>
          <p className="text-xs text-muted-foreground">{(e.userId && users[e.userId]) || "Hệ thống"} · {formatDateTime(e.occurredAt)}</p>
        </li>
      ))}
    </ol>
  );
}
