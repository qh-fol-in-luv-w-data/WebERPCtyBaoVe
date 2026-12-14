import { notFound } from "next/navigation";
import { DailyReportView } from "@/components/reports/daily-report-view";
import { dailyReportDataFor, resolveAccessToken } from "@/lib/data/reports";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Báo cáo hoạt động ngày" };

export default async function ClientReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await ensureDbReady();
  const now = getNow();
  const access = resolveAccessToken(db, token, now);
  if (!access) notFound();
  const data = dailyReportDataFor(db, access.report, now);
  return <DailyReportView data={data} variant="client" linkExpiresAt={access.link.expiresAt} />;
}
