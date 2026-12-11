import { PageHeader } from "@/components/patterns/page-header";
import { UrlDate } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { listDailyReports } from "@/lib/data/reports";
import { addDays, isRealDate, toVnDate } from "@/lib/domain/time";
import { ReportTable } from "./report-table";

export const metadata = { title: "Báo cáo ngày" };

export default async function DailyReportsPage({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { ngay } = await searchParams;
  const ctx = await getCtx("report.read");
  const date = ngay && isRealDate(ngay) ? ngay : addDays(toVnDate(ctx.now), -1);
  return (
    <>
      <PageHeader title="Báo cáo ngày" description="Mỗi mục tiêu một báo cáo cho ngày đã khép lại. Duyệt rồi gửi link cho khách hàng." />
      <div className="surface-frame flex flex-wrap items-end gap-3 p-3"><UrlDate param="ngay" label="Ngày" value={date} /></div>
      <ReportTable rows={listDailyReports(ctx, { date })} />
    </>
  );
}
