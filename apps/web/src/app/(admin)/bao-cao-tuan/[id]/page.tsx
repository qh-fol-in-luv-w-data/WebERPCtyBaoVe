import Link from "next/link";
import { ActionItemList } from "@/components/patterns/action-item-list";
import { INCIDENT_STATUS_META, PASS_META, SEVERITY_META, WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getWeeklyReport, type WeeklyReportDetail } from "@/lib/data/weekly-reports";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/domain/format";
import { ReviewActions } from "./review-form";

export const metadata = { title: "Chi tiết báo cáo tuần" };

const wrap = (text: string) => <span className="block min-w-[16rem] whitespace-normal">{text}</span>;
function answer(a: WeeklyReportDetail["answers"][number]) {
  if (a.value === "") return "—";
  if (a.itemType === "checkbox") return <StatusChip {...PASS_META[a.value === "ok" ? "pass" : "fail"]} />;
  return a.itemType === "rating" ? `${a.value}/5` : wrap(a.value);
}

export default async function WeeklyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("weekly_report.read");
  const d = guardPage(() => getWeeklyReport(ctx, decodeURIComponent(id)));
  const s = d.summary;
  const header = (
    <RecordHeader title={`Báo cáo tuần ${d.label}`} subtitle={<>{d.siteName} · {d.commanderName}</>}
      chips={<StatusChip {...WEEKLY_STATE_META[d.state]} detail={d.lateDays > 0 ? `nộp trễ ${d.lateDays} ngày` : undefined} />}
      stats={[
        { id: "nop-luc", label: "Nộp lúc", value: d.submittedAt ? formatDateTime(d.submittedAt) : "Chưa nộp" },
        { id: "tuan-thu", label: "Tuân thủ tuần tra", value: s && s.slotTotal > 0 ? formatPercent(s.compliancePct) : "Chưa có số liệu" },
        { id: "su-co", label: "Sự cố trong tuần", value: s ? String(s.incidents) : "—", href: d.incidents ? "#su-co-trong-tuan" : undefined },
        { id: "chuyen-tuan", label: "Việc chuyển tuần", value: String(d.backlog.filter((b) => b.decision === "carry" || b.pending).length), href: "#ton-dong" },
      ]}
      actions={d.can.review ? <ReviewActions id={d.id} /> : undefined} />
  );
  const content = (<>
    {d.returned && <p role="note" className="rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">Đã trả lại để sửa: {d.reviewNote}</p>}
    <SectionCard id="tong-hop" title="Tổng hợp tuần" description="Số liệu chốt lúc nộp.">
      {!s ? <p className="text-sm text-muted-foreground">Có sau khi chỉ huy nộp báo cáo.</p> : <DefinitionList items={[
        { label: "Lượt tuần tra", value: s.slotTotal === 0 ? "Chưa có số liệu tuần tra" : formatNumber(s.slotTotal) }, { label: "Bỏ sót", value: formatNumber(s.missed) }, { label: "Không an toàn", value: formatNumber(s.unsafe) },
        { label: "Sự cố", value: formatNumber(s.incidents) }, { label: "Việc mới", value: formatNumber(s.actionsOpened) }, { label: "Việc đã xong", value: formatNumber(s.actionsClosed) },
      ]} />}
    </SectionCard>
    <SectionCard id="noi-dung-bao-cao" title="Nội dung báo cáo" description={`Theo mẫu phiên bản ${d.templateVersion}.`}>
      <SimpleTable caption="Các mục báo cáo" columns={["Mục", "Trả lời", "Ghi chú"]} empty="Mẫu không có mục nào." rows={d.answers.map((a) => ({ key: a.id, cells: [wrap(a.content), answer(a), a.note ? wrap(a.note) : "—"] }))} />
    </SectionCard>
    {d.incidents && (
      <SectionCard id="su-co-trong-tuan" title="Sự cố trong tuần" description="Tự lấy từ sự cố của mục tiêu.">
        <SimpleTable caption="Sự cố trong tuần" columns={["Mã", "Loại sự cố", "Xảy ra lúc", "Mức độ", "Trạng thái"]} empty="Không có sự cố trong tuần."
          rows={d.incidents.map((i) => ({ key: i.id, cells: [
            <Link key="m" className="font-mono text-xs text-accent-foreground underline" href={`/su-co/${i.id}`}>{i.code}</Link>, wrap(i.incidentType), formatDateTime(i.occurredAt),
            <StatusChip key="d" {...SEVERITY_META[i.severity]} />, <StatusChip key="s" {...INCIDENT_STATUS_META[i.status]} />,
          ] }))} />
      </SectionCard>
    )}
    <SectionCard id="ton-dong" title="Việc tồn đọng">
      <SimpleTable caption="Việc tồn đọng" columns={["Mã", "Việc", "Cách xử lý", "Ghi chú", "Số tuần tồn"]} empty="Không có việc tồn đọng." rows={d.backlog.map((b) => ({ key: b.id, cells: [<span key="m" className="font-mono text-xs">{b.code}</span>, wrap(b.title), b.pending ? "Đã báo xong, chờ xác nhận" : b.decision === "done" ? "Đã xử lý xong" : "Chuyển tuần sau", wrap(b.note), <span key="n" className="tabular">{b.carriedWeeks}</span>] }))} />
    </SectionCard>
    <SectionCard id="viec-moi" title="Việc mới ghi trong báo cáo"><ActionItemList items={d.newItems} empty="Không có việc mới." /></SectionCard>
    <SectionCard id="de-xuat" title="Đề xuất, kiến nghị"><p className="text-sm whitespace-pre-line">{d.recommendation || "Không có đề xuất."}</p></SectionCard>
    {d.state === "reviewed" && <SectionCard id="phe-duyet" title="Phê duyệt"><DefinitionList items={[{ label: "Người duyệt", value: d.reviewerName }, { label: "Duyệt lúc", value: d.reviewedAt ? formatDateTime(d.reviewedAt) : null }, { label: "Nhận xét", value: d.reviewNote ?? "Không có" }]} /></SectionCard>}
  </>);
  return <RecordLayout header={header} tabs={[{ value: "bao-cao", label: "Báo cáo", content }]} activity={d.activity} users={d.userNames} />;
}
