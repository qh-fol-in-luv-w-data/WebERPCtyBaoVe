import Link from "next/link";
import { dayLabel } from "@/components/shift/shift-status";
import { getCtx } from "@/lib/data/context";
import { shiftTimes, swapOptions } from "@/lib/data/guard-shift";
import { guardPage } from "@/lib/data/page-guard";
import { SWAP_MIN_LEAD_H } from "@/lib/data/shift-requests";
import { SwapForm } from "../../request-forms";

export const metadata = { title: "Nhường ca" };

export default async function SwapPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params;
  const ctx = await getCtx("shift.self");
  const { shift, colleagues } = guardPage(() => swapOptions(ctx, decodeURIComponent(assignmentId)));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/m/lich-ca" className="inline-flex min-h-12 items-center text-accent-foreground underline">Lịch ca</Link></nav>
      <h1 className="text-xl font-bold">Nhường ca</h1>
      <div className="surface-frame p-4"><p className="font-medium">{dayLabel(shift.date)} · {shift.label}</p><p className="text-sm text-muted-foreground">{shift.siteName} · {shiftTimes(shift)}</p></div>
      {shift.canSwap ? (
        colleagues.length ? <SwapForm assignmentId={shift.id} colleagues={colleagues} /> : <p className="surface-frame p-4">Mục tiêu này không còn đồng nghiệp nào để nhường. Báo chỉ huy nếu không đi được.</p>
      ) : (
        <p className="surface-frame p-4">{shift.swapHint ?? `Chỉ nhường ca trước giờ vào ca ít nhất ${SWAP_MIN_LEAD_H} giờ.`}</p>
      )}
    </>
  );
}
