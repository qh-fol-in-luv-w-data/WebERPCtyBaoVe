import Link from "next/link";
import { ClipboardList, Settings2 } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { OutboxPreview } from "@/components/patterns/outbox-preview";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { UrlSelect } from "@/components/patterns/url-filters";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listWeeklyReports, weeklyReminders } from "@/lib/data/weekly-reports";
import { can } from "@/lib/domain/permissions";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { weekLabel } from "@/lib/domain/weekly-report";
import { WeeklyTable } from "./weekly-table";

export const metadata = { title: "Báo cáo tuần" };

export default async function WeeklyReportsPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const { tuan } = await searchParams;
  const ctx = await getCtx("weekly_report.read");
  const current = weekStartOf(toVnDate(ctx.now));
  const weeks = Array.from({ length: 8 }, (_, n) => addDays(current, -7 * n));
  // Mặc định tuần vừa kết thúc: đó là tuần đang chờ nộp và duyệt
  const week = tuan && weeks.includes(tuan) ? tuan : weeks[1]!;
  const rows = listWeeklyReports(ctx, { weekStart: week });
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.state)).length;
  const reminders = can(ctx.user, "weekly_report.review") ? weeklyReminders(ctx, week) : [];
  return (
    <>
      <PageHeader title="Báo cáo tuần" description={`Tuần ${weekLabel(week)}. Hạn nộp 12:00 thứ Hai tuần sau.`}
        actions={can(ctx.user, "weekly_report.configure") ? <Button asChild variant="outline"><Link href="/bao-cao-tuan/mau"><Settings2 aria-hidden className="size-4" />Mẫu báo cáo</Link></Button> : undefined} />
      <UrlSelect param="tuan" label="Tuần" value={week} options={weeks.map((w) => ({ value: w, label: weekLabel(w) }))} />
      {rows.length === 0 ? <EmptyState icon={ClipboardList} title="Không có mục tiêu nào" description="Không có mục tiêu nào chạy dự án trong tuần này." /> : (<>
        <KpiStrip label="Tình hình nộp báo cáo" items={[
          { id: "da-nop", label: "Đã nộp", value: `${count("submitted", "reviewed")}/${rows.length}`, primary: true }, { id: "cho-duyet", label: "Chờ duyệt", value: String(count("submitted")) },
          { id: "qua-han", label: "Quá hạn", value: String(count("overdue")), tone: "missed", alert: count("overdue") > 0 }, { id: "ton-dong", label: "Việc tồn đọng", value: String(rows.reduce((n, r) => n + r.backlog, 0)) },
        ]} />
        <WeeklyTable rows={rows} />
      </>)}
      {reminders.length > 0 && <SectionCard id="thu-nhac" title={`Thư nhắc đã gửi (${reminders.length})`}><div className="grid gap-3 lg:grid-cols-2">{reminders.map((m) => <OutboxPreview key={m.id} message={m} showLink={false} />)}</div></SectionCard>}
    </>
  );
}
