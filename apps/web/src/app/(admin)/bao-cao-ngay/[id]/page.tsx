import { StatTiles } from "@/components/patterns/stat-tile";
import { SectionCard } from "@/components/patterns/section-card";
import { DailyReportView } from "@/components/reports/daily-report-view";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getDailyReport } from "@/lib/data/reports";
import { reportStats } from "./report-stats";
import { ApproveButton, CreateLinkButton, LinkList } from "./report-actions";

export const metadata = { title: "Báo cáo ngày" };

export default async function DailyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("report.read");
  const r = guardPage(() => getDailyReport(ctx, id));
  const status = r.data.report.status;
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <DailyReportView data={r.data} variant="admin" headerExtra={<StatTiles items={reportStats(r.data, r.links)} />} />
      <aside className="no-print space-y-4 xl:sticky xl:top-20 xl:self-start" aria-label="Duyệt và gửi">
        {r.can.approve && (
          <SectionCard title="Duyệt và gửi">
            <div className="flex flex-wrap gap-2">
              {status === "draft" ? <ApproveButton reportId={id} /> : <CreateLinkButton reportId={id} contacts={r.contacts} />}
            </div>
          </SectionCard>
        )}
        <SectionCard id="link-gui-kh" title="Link đã gửi khách hàng"><LinkList reportId={id} links={r.links} canManage={r.can.approve} /></SectionCard>
      </aside>
    </div>
  );
}
