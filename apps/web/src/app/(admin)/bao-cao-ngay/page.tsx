import { PageHeader } from "@/components/patterns/page-header";
import { UrlDate } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { listDailyReports } from "@/lib/data/reports";
import { addDays, toVnDate } from "@/lib/domain/time";
import { ReportTable } from "./report-table";

export const metadata = { title: "Báo cáo ngày" };

export default async function DailyReportsPage({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { ngay } = await searchParams;
  const ctx = await getCtx("report.read");
  const date = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) ? ngay : addDays(toVnDate(ctx.now), -1);
  return (
    <>
      <PageHeader title="Báo cáo ngày" description="Mỗi mục tiêu một báo cáo cho ngày đã khép lại. Duyệt rồi gửi link cho khách hàng." />
      <UrlDate param="ngay" label="Ngày" value={date} />
      <ReportTable rows={listDailyReports(ctx, { date })} />
    </>
  );
}
