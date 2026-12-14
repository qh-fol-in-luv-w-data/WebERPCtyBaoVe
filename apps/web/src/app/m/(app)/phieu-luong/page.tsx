import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { periodLabel } from "@/components/payroll/payroll-status";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { myPayslips } from "@/lib/data/payslips";
import { formatVnd } from "@/lib/domain/format";

export const metadata = { title: "Phiếu lương" };

export default async function MyPayslipsPage() {
  const ctx = await getCtx("payslip.self");
  const rows = guardPage(() => myPayslips(ctx));
  return (
    <>
      <h1 className="text-xl font-bold">Phiếu lương</h1>
      <p className="text-sm text-muted-foreground">Phiếu hiện khi kế toán đã khóa kỳ lương.</p>
      {rows.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Chưa có phiếu lương nào.</p> : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/m/phieu-luong/${r.id}`} className="surface-frame flex min-h-14 items-center justify-between gap-2 px-4 py-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                <span><span className="block font-medium">{periodLabel(r.periodCode)}</span><span className="text-sm tabular-nums text-muted-foreground">Thực lĩnh {formatVnd(r.netVnd)}</span></span>
                <ChevronRight aria-hidden className="size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
