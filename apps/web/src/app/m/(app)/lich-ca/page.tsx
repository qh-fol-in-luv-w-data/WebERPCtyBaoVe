import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarOff } from "lucide-react";
import { StatusChip } from "@/components/patterns/status-chip";
import { ASSIGNMENT_STATUS_META, dayLabel, REQUEST_STATUS_META, SOURCE_LABEL, SWAP_STATUS_META, weekRangeLabel } from "@/components/shift/shift-status";
import { getCtx } from "@/lib/data/context";
import { guardWeek } from "@/lib/data/guard-shift";
import { guardPage } from "@/lib/data/page-guard";
import { formatDate } from "@/lib/domain/format";
import { isRealDate } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { CancelLeaveButton, SwapResponse } from "./shift-buttons";

export const metadata = { title: "Lịch ca" };

const navLink = "grid size-12 place-items-center rounded-md border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export default async function GuardShiftsPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const { tuan } = await searchParams;
  const ctx = await getCtx("shift.self");
  const w = guardPage(() => guardWeek(ctx, tuan && isRealDate(tuan) ? tuan : undefined));
  const total = w.days.reduce((n, d) => n + d.shifts.length, 0);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/m/lich-ca?tuan=${w.prevWeek}`} aria-label="Tuần trước" className={navLink}><ChevronLeft aria-hidden className="size-5" /></Link>
        <div className="text-center"><h1 className="text-xl font-bold">Lịch ca</h1><p className="text-sm text-muted-foreground">{weekRangeLabel(w.weekStart)} · {total} ca</p></div>
        <Link href={`/m/lich-ca?tuan=${w.nextWeek}`} aria-label="Tuần sau" className={navLink}><ChevronRight aria-hidden className="size-5" /></Link>
      </div>
      <Link href="/m/lich-ca/xin-nghi" className="flex h-14 w-full items-center justify-center gap-2 rounded-md bg-primary text-base font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none">
        <CalendarOff aria-hidden className="size-5" />Xin nghỉ
      </Link>

      {w.incoming.length > 0 && (
        <section aria-labelledby="duoc-nhuong" className="space-y-2">
          <h2 id="duoc-nhuong" className="text-base font-semibold">Ca được nhường cho bạn</h2>
          {w.incoming.map((s) => (
            <div key={s.id} className="surface-frame space-y-2 p-4" data-testid="ca-duoc-nhuong">
              <p className="font-medium">{dayLabel(s.shiftDate)} · {s.shiftLabel}</p>
              <p className="text-sm text-muted-foreground">{s.siteName} · từ {s.requesterName}. Lý do: {s.reason}</p>
              <SwapResponse id={s.id} from={s.requesterName} />
            </div>
          ))}
        </section>
      )}

      <section aria-labelledby="ca-tuan" className="space-y-3">
        <h2 id="ca-tuan" className="sr-only">Ca trong tuần</h2>
        {w.days.map((d) => (
          <div key={d.date} className="space-y-2" data-testid="ngay-ca">
            <h3 className={cn("text-sm font-semibold", d.date === w.today ? "text-accent-foreground" : "text-muted-foreground")}>{dayLabel(d.date)}{d.date === w.today ? " · Hôm nay" : ""}</h3>
            {d.shifts.length === 0 ? <p className="text-sm text-muted-foreground">Nghỉ</p> : d.shifts.map((s) => (
              <div key={s.id} className="surface-frame min-h-12 space-y-2 p-4" data-testid="the-ca">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{s.label}</p>
                    <p className="text-sm text-muted-foreground">{s.siteName}{SOURCE_LABEL[s.source] ? ` · ${SOURCE_LABEL[s.source]}` : ""}</p>
                  </div>
                  {s.status !== "planned" && <StatusChip size="lg" {...ASSIGNMENT_STATUS_META[s.status]} />}
                  {s.swapStatus && <StatusChip size="lg" {...SWAP_STATUS_META[s.swapStatus]} />}
                </div>
                {s.canSwap && <Link href={`/m/lich-ca/doi-ca/${s.id}`} className="flex h-12 items-center justify-center rounded-md border font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`Nhường ca ${dayLabel(s.date)}`}>Nhường ca</Link>}
                {s.swapHint && !s.swapStatus && <p className="text-sm text-muted-foreground">{s.swapHint}</p>}
              </div>
            ))}
          </div>
        ))}
      </section>

      <section aria-labelledby="don-cua-toi" className="space-y-2">
        <h2 id="don-cua-toi" className="text-base font-semibold">Đơn của tôi</h2>
        {w.leaves.length === 0 && w.outgoing.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Chưa có đơn nào.</p> : (
          <ul className="space-y-2">
            {w.leaves.map((l) => (
              <li key={l.id} className="surface-frame space-y-2 p-4" data-testid="don-nghi">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-medium">{l.leaveTypeLabel}</p><p className="text-sm text-muted-foreground">{formatDate(l.startDate)} – {formatDate(l.endDate)}</p></div>
                  <StatusChip size="lg" {...REQUEST_STATUS_META[l.status]} />
                </div>
                {l.decisionNote && <p className="text-sm">{l.decisionNote}</p>}
                {l.canCancel && <CancelLeaveButton id={l.id} />}
              </li>
            ))}
            {w.outgoing.map((s) => (
              <li key={s.id} className="surface-frame space-y-2 p-4" data-testid="don-nhuong">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-medium">Nhường ca {dayLabel(s.shiftDate)}</p><p className="text-sm text-muted-foreground">Cho {s.toEmployeeName} · {s.shiftLabel}</p></div>
                  <StatusChip size="lg" {...SWAP_STATUS_META[s.status]} />
                </div>
                {s.decisionNote && <p className="text-sm">{s.decisionNote}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
