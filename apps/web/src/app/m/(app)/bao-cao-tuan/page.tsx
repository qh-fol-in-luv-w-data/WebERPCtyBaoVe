import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { commanderWeeks } from "@/lib/data/weekly-reports";
import { formatDateTime } from "@/lib/domain/format";

export const metadata = { title: "Báo cáo tuần" };

export default async function WeeksPage() {
  const ctx = await getCtx("weekly_report.submit");
  const weeks = guardPage(() => commanderWeeks(ctx));
  return (
    <>
      <h1 className="text-xl font-bold">Báo cáo tuần</h1>
      <ul className="space-y-2">
        {weeks.map((w) => (
          <li key={w.weekStart}>
            <Link href={`/m/bao-cao-tuan/${w.weekStart}`} className="surface-frame flex min-h-12 items-center justify-between gap-3 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span className="space-y-1"><span className="block font-medium">Tuần {w.label}</span><StatusChip size="lg" {...WEEKLY_STATE_META[w.state]} />
                {w.submittedAt && <span className="block text-sm text-muted-foreground">Nộp lúc {formatDateTime(w.submittedAt)}</span>}</span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
