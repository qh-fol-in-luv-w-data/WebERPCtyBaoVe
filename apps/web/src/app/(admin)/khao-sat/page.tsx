import Link from "next/link";
import { MessageSquareHeart } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { surveySummary } from "@/lib/data/surveys";
import { can } from "@/lib/domain/permissions";
import { periodLabel } from "@/lib/domain/survey";
import { InvitationTable } from "./invitation-table";
import { SurveyTabs } from "./survey-tabs";

export const metadata = { title: "Khảo sát khách hàng" };

export default async function SurveyPage({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const { ky } = await searchParams;
  const ctx = await getCtx("survey.read");
  const s = surveySummary(ctx, { period: ky });
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description="Kết quả đánh giá dịch vụ của khách hàng. Câu Không đạt tự thành việc cần xử lý." />
      <SurveyTabs active="tong-hop" manage={can(ctx.user, "survey.manage")} />
      {!s.period ? <EmptyState icon={MessageSquareHeart} title="Chưa gửi khảo sát nào" description="Khảo sát gửi theo lịch sẽ hiện ở đây." /> : (<>
        <UrlSelect param="ky" label="Kỳ khảo sát" value={s.period} options={s.periods.map((p) => ({ value: p, label: periodLabel(p) }))} />
        <KpiStrip label="Kết quả kỳ này" items={[
          { id: "tra-loi", label: "Đã trả lời", value: `${s.answered}/${s.sent}`, primary: true }, { id: "dat", label: "Đạt", value: String(s.passed) },
          { id: "khong-dat", label: "Không đạt", value: String(s.failed), tone: "missed", alert: s.failed > 0 }, { id: "viec-mo", label: "Việc đang mở", value: String(s.openItems) },
        ]} />
        <InvitationTable rows={s.rows} mode="summary" />
        <SectionCard id="theo-muc-tieu" title="Kết quả theo mục tiêu" description="Chỉ tính các câu hỏi riêng từng mục tiêu.">
          <SimpleTable caption="Kết quả theo mục tiêu" columns={["Mục tiêu", "Chi nhánh", "Câu đạt", "Câu không đạt", "Việc đang mở", "Phản hồi"]} empty="Chưa có khách hàng nào trả lời trong kỳ này." rows={s.sites.map((x) => ({ key: x.siteId, cells: [x.siteName, x.branchName, x.passed, x.failed, x.openItems,
            <span key="p" className="inline-flex gap-3">{x.responses.map((r) => <Link key={r.id} className="text-accent-foreground underline" href={`/khao-sat/phan-hoi/${r.id}`}>{r.contactName}</Link>)}</span>] }))} />
        </SectionCard>
      </>)}
    </>
  );
}
