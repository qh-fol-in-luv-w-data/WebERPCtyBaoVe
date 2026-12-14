import Link from "next/link";
import { PROJECT_STATUS_META } from "@/components/patterns/business-status";
import { EmptyState } from "@/components/patterns/empty-state";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getProject } from "@/lib/data/projects";
import { formatDate } from "@/lib/domain/format";
import { EndProjectButton } from "../../../khach-hang/project-form";

export const metadata = { title: "Chi tiết dự án" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("site.read");
  const d = guardPage(() => getProject(ctx, decodeURIComponent(id)));
  const p = d.project;
  const customer = <Link className="text-accent-foreground underline" href={`/khach-hang/${d.customer.id}`}>{d.customer.name}</Link>;
  const header = <RecordHeader title={p.name} subtitle={<><span className="font-mono">{p.code}</span> · {customer}</>} chips={<StatusChip {...PROJECT_STATUS_META[p.status]} />} actions={d.can.write && p.status !== "ended" ? <EndProjectButton id={p.id} name={p.name} /> : undefined} />;
  const content = (<>
    <SectionCard id="thong-tin" title="Thông tin dự án"><DefinitionList items={[{ label: "Khách hàng", value: customer }, { label: "Loại dịch vụ", value: p.serviceType }, { label: "Chi nhánh quản lý", value: d.branchName }, { label: "Bắt đầu", value: formatDate(p.startDate) }, { label: "Kết thúc", value: p.endDate ? formatDate(p.endDate) : "Không thời hạn" }]} /></SectionCard>
    <SectionCard id="muc-tieu" title="Mục tiêu thuộc dự án"><SimpleTable caption="Mục tiêu thuộc dự án" columns={["Mã", "Mục tiêu", "Địa chỉ", "Chỉ huy", "Từ ngày", "Đến ngày"]} empty="Dự án chưa có mục tiêu." rows={d.sites.map((s) => ({ key: s.id, cells: [
      <span key="m" className="font-mono text-xs">{s.code}</span>, <Link key="t" className="font-medium text-accent-foreground hover:underline" href={`/muc-tieu/${s.id}`}>{s.name}</Link>, s.address, s.commanderName ?? "Chưa có", formatDate(s.fromDate), s.toDate ? formatDate(s.toDate) : "Đang áp dụng",
    ] }))} /></SectionCard>
  </>);
  return <RecordLayout header={header} tabs={[
    { value: "tong-quan", label: "Tổng quan", content },
    { value: "dinh-bien", label: "Định biên", content: <EmptyState title="Định biên sắp triển khai" description="Định biên thuộc module Ca và công." /> },
  ]} activity={d.activity} users={d.userNames} />;
}
