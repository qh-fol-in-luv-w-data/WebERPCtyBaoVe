import Link from "next/link";
import { Camera } from "lucide-react";
import { Countdown } from "@/components/mobile/countdown";
import { getCtx } from "@/lib/data/context";
import { guardToday } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { formatTime } from "@/lib/domain/format";

export const metadata = { title: "Hôm nay" };

export default async function TodayPage() {
  const ctx = await getCtx("patrol.submit");
  const t = guardPage(() => guardToday(ctx));
  const serverNow = ctx.now.getTime();
  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Hôm nay</h1>
        <p className="text-sm text-muted-foreground">{t.siteName} · {t.userName} ({t.roleLabel})</p>
      </div>
      <section aria-labelledby="can-chup" className="space-y-2">
        <h2 id="can-chup" className="text-base font-semibold">Cần chụp ngay</h2>
        {t.open.length === 0 ? <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Không có ô nào đang mở.</p> : (
          <ul className="space-y-2">
            {t.open.map((s) => (
              <li key={s.slotId} data-testid="o-can-chup" className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-medium">{s.pointName}</p><p className="font-mono text-xs text-muted-foreground">{s.pointCode}</p></div>
                  <p className="text-right text-sm">Hạn {formatTime(s.dueAt)}<span className="block text-xs text-muted-foreground"><Countdown to={s.dueAt} serverNow={serverNow} prefix="Còn" /></span></p>
                </div>
                <Link href={`/m/tuan-tra?chup=${encodeURIComponent(s.slotId)}`}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  <Camera aria-hidden className="size-5" />Chụp {s.pointName}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="ke-tiep" className="space-y-2">
        <h2 id="ke-tiep" className="text-base font-semibold">Ô kế tiếp</h2>
        <div data-testid="o-ke-tiep" className="rounded-xl border bg-card p-4 text-sm">
          {t.next ? <><p className="font-medium">{t.next.pointName}</p><p>Mở lúc {formatTime(t.next.opensAt)} · <Countdown to={t.next.opensAt} serverNow={serverNow} prefix="còn" /></p></> : <p className="text-muted-foreground">Không còn ô nào trong 12 giờ tới.</p>}
        </div>
      </section>
      <section aria-labelledby="trong-ca" className="space-y-2">
        <h2 id="trong-ca" className="text-base font-semibold">Trong 12 giờ qua</h2>
        <p className="rounded-xl border bg-card p-4 text-sm">Đã chụp {t.done} ô · Bỏ sót {t.missed} ô</p>
      </section>
      <section aria-labelledby="viec-can-lam" className="space-y-2">
        <h2 id="viec-can-lam" className="text-base font-semibold">Việc cần làm</h2>
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Vào/ra ca có ở đợt 3; bài học bắt buộc và báo cáo tuần của chỉ huy có ở đợt 2.</p>
      </section>
    </>
  );
}
