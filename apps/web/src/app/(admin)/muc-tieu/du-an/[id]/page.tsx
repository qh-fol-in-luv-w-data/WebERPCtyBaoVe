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
import { can } from "@/lib/domain/permissions";
import { toVnDate, weekStartOf } from "@/lib/domain/time";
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
  // Định biên nhập ở Phân ca của từng mục tiêu (luật P9); ở đây chỉ dẫn sang, và chỉ khi người xem mở được Phân ca
  const week = weekStartOf(toVnDate(ctx.now));
  const staffing = !can(ctx.user, "shift.read") ? <EmptyState title="Định biên quản lý ở Phân ca" description="Bạn chưa có quyền xem Phân ca." />
    : d.sites.length === 0 ? <EmptyState title="Dự án chưa có mục tiêu" description="Thêm mục tiêu vào dự án rồi nhập định biên ở Phân ca." />
    : <EmptyState title="Định biên nhập ở Phân ca" description="Mỗi mục tiêu có định biên riêng, nằm trong lịch trực tuần của mục tiêu đó." action={
      <ul className="space-y-2 text-sm">{d.sites.map((s) => <li key={s.id}><Link className="text-accent-foreground underline" href={`/phan-ca/${s.id}/${week}#dinh-bien`}>Định biên {s.name}</Link></li>)}</ul>} />;
  return <RecordLayout header={header} tabs={[
    { value: "tong-quan", label: "Tổng quan", content },
    { value: "dinh-bien", label: "Định biên", content: staffing },
  ]} activity={d.activity} users={d.userNames} />;
}
