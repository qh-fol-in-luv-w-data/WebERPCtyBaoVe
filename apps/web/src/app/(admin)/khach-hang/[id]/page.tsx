import Link from "next/link";
import { CUSTOMER_STATUS_META, PASS_META, PROJECT_STATUS_META } from "@/components/patterns/business-status";
import { EmptyState } from "@/components/patterns/empty-state";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { branchOptions, getCustomer } from "@/lib/data/customers";
import { guardPage } from "@/lib/data/page-guard";
import { freeSiteOptions } from "@/lib/data/projects";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
import { contractsOfCustomer } from "@/lib/data/contracts";
import { toVnDate } from "@/lib/domain/time";
import { addContactAction, createSiteAction, updateCustomerLegalAction } from "../actions";
import { ContactFlag } from "../contact-flag";
import { ProjectDialog } from "../project-form";

export const metadata = { title: "Chi tiết khách hàng" };

const YES_NO = [{ value: "co", label: "Có" }, { value: "khong", label: "Không" }];
const link = "font-medium text-accent-foreground hover:underline";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("site.read");
  const d = guardPage(() => getCustomer(ctx, decodeURIComponent(id)));
  const { customer: c } = d;
  const last = d.surveys?.find((s) => s.pass !== null);
  const branches = branchOptions(ctx);
  const header = <RecordHeader title={c.name} subtitle={<><span className="font-mono">{c.code}</span> · {d.branchName}</>} chips={<StatusChip {...CUSTOMER_STATUS_META[c.status]} />}
    stats={[
      { id: "du-an", label: "Dự án đang chạy", value: String(d.projects.filter((p) => p.status === "active").length) }, { id: "muc-tieu", label: "Mục tiêu", value: String(d.sites.length) }, { id: "lien-he", label: "Người liên hệ", value: String(d.contacts.length) },
      ...(d.surveys ? [{ id: "khao-sat", label: "Khảo sát gần nhất", value: last ? `${last.pass ? "Đạt" : "Không đạt"} (${last.periodLabel})` : "Chưa có phản hồi" }] : []),
    ]} />;
  const overview = (<>
    <SectionCard id="phap-ly" title="Thông tin pháp lý" action={d.can.write ? (
      <FormDialog title="Sửa thông tin pháp lý" trigger={<Button size="sm" variant="outline">Sửa</Button>}>
        <SchemaForm schemaKey="customerLegal" submitLabel="Lưu" successMessage="Đã lưu thông tin khách hàng" defaults={{ name: c.name, taxCode: c.taxCode, address: c.address, status: c.status }} action={updateCustomerLegalAction.bind(null, c.id)}
          fields={[{ name: "name", label: "Tên khách hàng", type: "text", required: true, span: 6 }, { name: "taxCode", label: "Mã số thuế", type: "text", required: true }, { name: "status", label: "Trạng thái", type: "select", required: true, options: Object.entries(CUSTOMER_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }, { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 }]} />
      </FormDialog>
    ) : undefined}><DefinitionList items={[{ label: "Tên", value: c.name }, { label: "Mã số thuế", value: c.taxCode, mono: true }, { label: "Địa chỉ", value: c.address }]} /></SectionCard>
    <SectionCard id="phu-trach" title="Phụ trách"><DefinitionList items={[{ label: "Chi nhánh", value: d.branchName }]} /></SectionCard>
  </>);
  const contacts = (
    <SectionCard id="nguoi-lien-he" title="Người liên hệ" action={d.can.write ? (
      <FormDialog title="Thêm người liên hệ" trigger={<Button size="sm" variant="outline">Thêm người liên hệ</Button>}>
        <SchemaForm schemaKey="customerContact" submitLabel="Thêm" successMessage="Đã thêm người liên hệ" defaults={{ fullName: "", jobTitle: "", email: "", phone: "", receiveDailyReport: "khong", receiveSurvey: "khong" }} action={addContactAction.bind(null, c.id)}
          fields={[{ name: "fullName", label: "Họ tên", type: "text", required: true }, { name: "jobTitle", label: "Chức vụ", type: "text", required: true }, { name: "email", label: "Email", type: "email", required: true }, { name: "phone", label: "Điện thoại", type: "tel", required: true },
            { name: "receiveDailyReport", label: "Nhận báo cáo ngày", type: "select", required: true, options: YES_NO }, { name: "receiveSurvey", label: "Nhận khảo sát", type: "select", required: true, options: YES_NO }]} />
      </FormDialog>
    ) : undefined}>
      <SimpleTable caption="Người liên hệ" columns={["Họ tên", "Chức vụ", "Điện thoại", "Email", "Nhận báo cáo ngày", "Nhận khảo sát"]} empty="Chưa có người liên hệ." rows={d.contacts.map((x) => ({ key: x.id, cells: [
        x.fullName, x.jobTitle, x.phone, x.email,
        <ContactFlag key="r" customerId={c.id} contactId={x.id} flag="receiveDailyReport" checked={x.receiveDailyReport} label={`${x.fullName} nhận báo cáo ngày`} disabled={!d.can.write} />,
        <ContactFlag key="s" customerId={c.id} contactId={x.id} flag="receiveSurvey" checked={x.receiveSurvey} label={`${x.fullName} nhận khảo sát`} disabled={!d.can.write} />,
      ] }))} />
    </SectionCard>
  );
  const projects = (
    <SectionCard id="du-an" title="Dự án" action={d.can.write ? <ProjectDialog customerId={c.id} sites={freeSiteOptions(ctx, c.id)} today={toVnDate(ctx.now)} /> : undefined}>
      <SimpleTable caption="Dự án của khách hàng" columns={["Mã", "Dự án", "Loại dịch vụ", "Thời gian", "Trạng thái"]} empty="Chưa có dự án." rows={d.projects.map((p) => ({ key: p.id, cells: [
        <span key="m" className="font-mono text-xs">{p.code}</span>, <Link key="t" className={link} href={`/muc-tieu/du-an/${p.id}`}>{p.name}</Link>, p.serviceType, `${formatDate(p.startDate)} – ${p.endDate ? formatDate(p.endDate) : "không thời hạn"}`, <StatusChip key="s" {...PROJECT_STATUS_META[p.status]} />,
      ] }))} />
    </SectionCard>
  );
  const sites = (
    <SectionCard id="muc-tieu" title="Mục tiêu" action={d.can.write ? (
      <FormDialog title="Thêm mục tiêu" trigger={<Button size="sm" variant="outline">Thêm mục tiêu</Button>}>
        <SchemaForm schemaKey="siteCreate" submitLabel="Thêm mục tiêu" successMessage="Đã thêm mục tiêu" defaults={{ name: "", address: "", branchId: branches.length === 1 ? branches[0]!.value : "", lat: "", lng: "" }} action={createSiteAction.bind(null, c.id)}
          fields={[{ name: "name", label: "Tên mục tiêu", type: "text", required: true, span: 6 }, { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 }, { name: "branchId", label: "Chi nhánh quản lý", type: "select", required: true, options: branches, span: 6 },
            { name: "lat", label: "Vĩ độ", type: "text", required: true, hint: "Ví dụ 21.03" }, { name: "lng", label: "Kinh độ", type: "text", required: true, hint: "Ví dụ 105.79" }]} />
      </FormDialog>
    ) : undefined}>
      <SimpleTable caption="Mục tiêu của khách hàng" columns={["Mã", "Mục tiêu", "Địa chỉ"]} empty="Chưa có mục tiêu." rows={d.sites.map((s) => ({ key: s.id, cells: [<span key="m" className="font-mono text-xs">{s.code}</span>, <Link key="t" className={link} href={`/muc-tieu/${s.id}`}>{s.name}</Link>, s.address] }))} />
    </SectionCard>
  );
  const contractRows = contractsOfCustomer(ctx, c.id);
  const contracts = contractRows === null
    ? <EmptyState title="Bạn chưa có quyền xem hợp đồng dịch vụ" description="Thời hạn từng dịch vụ xem ở tab Dự án." />
    : (
      <SectionCard title="Hợp đồng dịch vụ" action={<Link className={link} href={`/hop-dong?tab=dich-vu&q=${encodeURIComponent(c.name)}`}>Mở kho hợp đồng</Link>}>
        <SimpleTable caption="Hợp đồng dịch vụ" columns={["Số HĐ", "Tên", "Hiệu lực", "Giá trị", "Trạng thái"]} empty="Khách hàng chưa có hợp đồng dịch vụ."
          rows={contractRows.map((r) => ({ key: r.id, cells: [
            <Link key="n" className={`${link} font-mono`} href={r.href}>{r.contractNo}</Link>, r.title,
            `${formatDate(r.effectiveFrom)} – ${r.effectiveTo ? formatDate(r.effectiveTo) : "không thời hạn"}`, r.valueVnd !== null ? formatVnd(r.valueVnd) : "—",
            <StatusChip key="s" {...CONTRACT_PHASE_META[r.phase]} />,
          ] }))} />
      </SectionCard>
    );
  const surveys = (
    <SectionCard id="khao-sat" title="Khảo sát và phản hồi">
      <SimpleTable caption="Khảo sát của khách hàng" columns={["Kỳ", "Dự án", "Người nhận", "Gửi ngày", "Kết quả", "Ý kiến chung"]} empty="Chưa gửi khảo sát nào." rows={(d.surveys ?? []).map((s) => ({ key: s.invitationId, cells: [
        s.responseId ? <Link key="k" className={link} href={`/khao-sat/phan-hoi/${s.responseId}`}>{s.periodLabel}</Link> : s.periodLabel, s.projectName, s.contactName, formatDate(s.sentAt), s.pass === null ? "Chưa trả lời" : <StatusChip key="p" {...PASS_META[s.pass ? "pass" : "fail"]} />, <span key="y" className="block min-w-[16rem] whitespace-normal">{s.comment || "—"}</span>,
      ] }))} />
    </SectionCard>
  );
  return <RecordLayout header={header} activity={d.activity} users={d.userNames} tabs={[
    { value: "tong-quan", label: "Tổng quan", content: overview }, { value: "lien-he", label: "Người liên hệ", content: contacts }, { value: "du-an", label: "Dự án", content: projects }, { value: "muc-tieu", label: "Mục tiêu", content: sites }, { value: "hop-dong", label: "Hợp đồng dịch vụ", content: contracts },
    ...(d.surveys ? [{ value: "khao-sat", label: "Khảo sát & phản hồi", content: surveys }] : []),
  ]} />;
}
