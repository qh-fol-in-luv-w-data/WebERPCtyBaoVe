import Link from "next/link";
import { Camera, ChevronRight } from "lucide-react";
import { Countdown } from "@/components/mobile/countdown";
import { ShiftNowCard } from "@/components/mobile/shift-now-card";
import { TodoList } from "@/components/mobile/todo-list";
import { StatusChip } from "@/components/patterns/status-chip";
import { currentShiftFor } from "@/lib/data/attendance";
import { getCtx } from "@/lib/data/context";
import { guardToday } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { myPayslips } from "@/lib/data/payslips";
import { guardTodos } from "@/lib/data/todos";
import { formatTime } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { checkInAction, checkOutAction } from "./lich-ca/actions";
import { slotChip } from "./slot-chip";

export const metadata = { title: "Hôm nay" };

const chupHref = (slotId: string) => `/m/tuan-tra?chup=${encodeURIComponent(slotId)}`;

export default async function TodayPage() {
  const ctx = await getCtx("patrol.submit");
  const t = guardPage(() => guardToday(ctx));
  const todos = guardTodos(ctx);
  const serverNow = ctx.now.getTime();
  const first = t.open[0];
  // Đồng hồ phần đầu: tới hạn của ô đang mở sớm nhất, không có thì tới giờ mở ô kế tiếp
  const countdownTo = first?.dueAt ?? t.next?.opensAt;
  const payslip = can(ctx.user, "payslip.self") ? myPayslips(ctx)[0] : undefined;
  const cur = can(ctx.user, "attendance.self") ? currentShiftFor(ctx) : null;
  return (
    <>
      <div className="surface-frame space-y-1 p-4">
        <p className="text-xs text-muted-foreground">{t.siteName} · {t.userName} ({t.roleLabel})</p>
        <h1 className="text-xl font-bold">Hôm nay</h1>
        {countdownTo && <p className="text-base font-medium tabular-nums"><Countdown to={countdownTo} serverNow={serverNow} prefix="Còn" /></p>}
      </div>
      {cur && (
        <ShiftNowCard serverNow={serverNow} onCheckIn={checkInAction} onCheckOut={checkOutAction} shift={{
          siteName: cur.siteName, shiftLabel: cur.shiftLabel, plannedStart: cur.assignment?.plannedStart ?? null, plannedEnd: cur.assignment?.plannedEnd ?? null,
          checkInAt: cur.record?.checkInAt ?? null, canCheckIn: cur.canCheckIn, canCheckOut: cur.canCheckOut, reason: cur.reason,
        }} />
      )}
      {first && (
        <Link href={chupHref(first.slotId)}
          className={cur?.canCheckIn
            ? "flex h-14 w-full items-center justify-center gap-2 rounded-md border-2 border-foreground/20 bg-card text-base font-semibold text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            : "flex h-14 w-full items-center justify-center gap-2 rounded-md bg-primary text-base font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"}>
          <Camera aria-hidden className="size-5" />Chụp {first.pointName}
        </Link>
      )}
      <section aria-labelledby="can-chup" className="space-y-2">
        <h2 id="can-chup" className="text-base font-semibold">Cần chụp ngay</h2>
        {t.open.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Không có ô nào đang mở.</p> : (
          <ul className="space-y-2 border-l-2 pl-4">
            {t.open.map((s, i) => (
              <li key={s.slotId} data-testid="o-can-chup">
                {/* Mục đầu đã có nút chính cùng tên ở trên: chỉ các mục sau mang nhãn "Chụp …" để không trùng tên link */}
                <Link href={chupHref(s.slotId)} aria-label={i > 0 ? `Chụp ${s.pointName}` : undefined}
                  className="surface-frame flex min-h-12 items-start justify-between gap-2 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium">{s.pointName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{s.pointCode}</p>
                    <StatusChip size="lg" {...slotChip(s, serverNow)} />
                  </div>
                  <p className="shrink-0 text-right text-sm tabular-nums">Hạn {formatTime(s.dueAt)}<span className="block text-xs text-muted-foreground"><Countdown to={s.dueAt} serverNow={serverNow} prefix="Còn" /></span></p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="ke-tiep" className="space-y-2">
        <h2 id="ke-tiep" className="text-base font-semibold">Ô kế tiếp</h2>
        <div data-testid="o-ke-tiep" className="surface-frame p-4">
          {t.next ? <><p className="font-medium">{t.next.pointName}</p><p>Mở lúc {formatTime(t.next.opensAt)} · <Countdown to={t.next.opensAt} serverNow={serverNow} prefix="còn" /></p></> : <p className="text-muted-foreground">Không còn ô nào trong 12 giờ tới.</p>}
        </div>
      </section>
      <section aria-labelledby="trong-ca" className="space-y-2">
        <h2 id="trong-ca" className="text-base font-semibold">Trong 12 giờ qua</h2>
        <p className="surface-frame p-4">Đã chụp {t.done} ô · Bỏ sót {t.missed} ô</p>
      </section>
      <section aria-labelledby="viec-can-lam" className="space-y-2">
        <h2 id="viec-can-lam" className="text-base font-semibold">Việc cần làm</h2>
        <TodoList todos={todos} />
        {payslip && <Link href={`/m/phieu-luong/${payslip.id}`} className="surface-frame flex min-h-12 items-center justify-between px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">Phiếu lương {payslip.periodCode.slice(5, 7)}/{payslip.periodCode.slice(0, 4)} đã có<ChevronRight aria-hidden className="size-4" /></Link>}
      </section>
    </>
  );
}
