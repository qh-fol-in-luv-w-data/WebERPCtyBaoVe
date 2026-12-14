import Link from "next/link";
import { getCtx } from "@/lib/data/context";
import { toVnDate } from "@/lib/domain/time";
import { LeaveForm } from "../request-forms";

export const metadata = { title: "Xin nghỉ" };

export default async function LeavePage() {
  const ctx = await getCtx("shift.self");
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/m/lich-ca" className="inline-flex min-h-12 items-center text-accent-foreground underline">Lịch ca</Link></nav>
      <h1 className="text-xl font-bold">Xin nghỉ</h1>
      <p className="text-sm text-muted-foreground">Chỉ huy duyệt đơn. Ca trong những ngày nghỉ sẽ được xếp người thay.</p>
      <LeaveForm today={toVnDate(ctx.now)} />
    </>
  );
}
