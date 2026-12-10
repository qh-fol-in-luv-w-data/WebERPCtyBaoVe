import { notFound } from "next/navigation";
import { DailyReportView } from "@/components/reports/daily-report-view";
import { buildDailyReportData, resolveAccessToken } from "@/lib/data/reports";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Báo cáo hoạt động ngày" };

export default async function ClientReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = getDb();
  const now = getNow();
  const access = resolveAccessToken(db, token, now);
  if (!access) notFound();
  const data = buildDailyReportData(db, access.report, now);
  return <DailyReportView data={data} variant="client" linkExpiresAt={access.link.expiresAt} />;
}
