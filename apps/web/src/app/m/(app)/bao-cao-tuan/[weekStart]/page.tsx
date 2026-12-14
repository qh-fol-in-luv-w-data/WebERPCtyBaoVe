import Link from "next/link";
import { WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getWeeklyForm } from "@/lib/data/weekly-reports";
import { formatNumber, formatPercent } from "@/lib/domain/format";
import { WeeklyForm } from "./weekly-form";

export const metadata = { title: "Nộp báo cáo tuần" };

export default async function WeeklyFormPage({ params }: { params: Promise<{ weekStart: string }> }) {
  const { weekStart } = await params;
  const ctx = await getCtx("weekly_report.submit");
  const f = guardPage(() => getWeeklyForm(ctx, weekStart));
  const s = f.summary;
  return (
    <>
      <div className="space-y-1">
        <Link href="/m/bao-cao-tuan" className="inline-flex min-h-12 items-center text-accent-foreground underline">Các tuần khác</Link>
        <h1 className="text-xl font-bold">Báo cáo tuần {f.label}</h1>
        <p className="text-sm text-muted-foreground">{f.siteName}</p>
        <StatusChip size="lg" {...WEEKLY_STATE_META[f.state]} />
      </div>
      {f.returnedNote && <p role="note" className="rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"><strong>Quản lý trả lại:</strong> {f.returnedNote}</p>}
      <section aria-labelledby="so-lieu" className="surface-frame space-y-1 p-4">
        <h2 id="so-lieu" className="text-base font-semibold">Số liệu trong tuần</h2>
        {s.slotTotal === 0 ? <p className="text-muted-foreground">Chưa có số liệu tuần tra.</p> : <p>Tuân thủ tuần tra {formatPercent(s.compliancePct)} · Bỏ sót {formatNumber(s.missed)} · Không an toàn {formatNumber(s.unsafe)}</p>}
        <p>Sự cố {s.incidents} · Việc mới {s.actionsOpened} · Việc xong {s.actionsClosed}</p>
      </section>
      {f.editable ? <WeeklyForm form={f} /> : (
        <p className="surface-frame p-4">{f.state === "not_open" ? "Báo cáo tuần này mở từ thứ Sáu." : f.state === "reviewed" ? "Báo cáo đã được duyệt." : "Báo cáo đã nộp, đang chờ quản lý duyệt."}</p>
      )}
    </>
  );
}
