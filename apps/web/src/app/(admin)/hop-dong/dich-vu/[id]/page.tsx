import Link from "next/link";
import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
import { DocumentList } from "@/components/contract/document-list";
import { UploadDialog } from "@/components/contract/upload-dialog";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PROPOSED_NOTE } from "@/components/patterns/page-header";
import { RecordHeader } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { customerOptions, getServiceContract } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { ContractStatusButtons, ServiceContractDialog } from "../../contract-actions";
import { ReminderList } from "../../reminder-list";

export const metadata = { title: "Hợp đồng dịch vụ" };
const link = "font-medium text-accent-foreground hover:underline";

export default async function ServiceContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.service.read");
  const d = guardPage(() => getServiceContract(ctx, decodeURIComponent(id)));
  const c = d.contract;
  const target = { type: "service" as const, id: c.id };
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong?tab=dich-vu" className="text-accent-foreground underline">Hợp đồng</Link><span className="text-muted-foreground"> / {c.contractNo}</span></nav>
      <RecordHeader title={`HĐ ${c.contractNo}`} subtitle={<><Link className={link} href={`/khach-hang/${d.customer.id}`}>{d.customer.name}</Link> · {c.title}<span className="mt-1 block text-[13px]">{PROPOSED_NOTE}</span></>}
        chips={<><StatusChip {...CONTRACT_PHASE_META[d.phase]} />{c.autoRenew && <span className="text-[13px] text-muted-foreground">Tự gia hạn</span>}</>}
        stats={[
          { id: "gia-tri", label: "Giá trị", value: c.valueVnd !== null ? formatVnd(c.valueVnd) : "Chưa nhập" },
          { id: "hieu-luc", label: "Hiệu lực", value: `${formatDate(c.effectiveFrom)} – ${c.effectiveTo ? formatDate(c.effectiveTo) : "không thời hạn"}` },
        ]}
        actions={d.can.manage ? <>
          <ContractStatusButtons id={c.id} contractNo={c.contractNo} activate={d.can.activate} terminate={d.can.terminate} />
          {d.can.edit && <ServiceContractDialog id={c.id} activeOnly={!d.can.editCore} customers={customerOptions(ctx)} defaults={{ contractNo: c.contractNo, title: c.title, customerId: c.customerId, projectIds: c.projectIds, signedDate: c.signedDate ?? "", effectiveFrom: c.effectiveFrom,
            effectiveTo: c.effectiveTo ?? "", valueVnd: c.valueVnd === null ? "" : String(c.valueVnd), autoRenew: c.autoRenew ? "co" : "khong", noticeDays: String(c.noticeDays) }} />}
        </> : undefined} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <SectionCard id="tong-quan" title="Tổng quan">
            <div className="grid gap-6 md:grid-cols-3">
              <div><h3 className="text-group mb-2">Các bên</h3><DefinitionList items={[
                { label: "Bên A", value: d.customer.name }, { label: "Mã số thuế", value: d.customer.taxCode, mono: true }, { label: "Địa chỉ", value: d.customer.address },
                { label: "Bên B", value: d.companyName }, { label: "Chi nhánh phụ trách", value: d.branchName },
              ]} /></div>
              <div><h3 className="text-group mb-2">Thời hạn và báo trước</h3><DefinitionList items={[
                { label: "Ngày ký", value: c.signedDate ? formatDate(c.signedDate) : "Chưa ký" }, { label: "Hiệu lực từ", value: formatDate(c.effectiveFrom) },
                { label: "Hết hạn", value: c.effectiveTo ? formatDate(c.effectiveTo) : "Không thời hạn" }, { label: "Báo trước", value: `${c.noticeDays} ngày` },
                { label: "Tự gia hạn", value: c.autoRenew ? "Có" : "Không" },
              ]} /></div>
              <div><h3 className="text-group mb-2">Giá trị</h3><DefinitionList items={[{ label: "Giá trị hợp đồng", value: c.valueVnd !== null ? formatVnd(c.valueVnd) : "Chưa nhập" }]} /></div>
            </div>
          </SectionCard>
          <SectionCard id="du-an" title="Dự án và mục tiêu áp dụng">
            {d.projects.length === 0 ? <p className="text-sm text-muted-foreground">Chưa gắn dự án.</p> : (
              <ul className="space-y-2 text-sm">{d.projects.map((p) => (
                <li key={p.id}><span className="font-medium">{p.code} · {p.name}</span>
                  {p.sites.length > 0 && <span className="block text-muted-foreground">{p.sites.map((s) => `${s.code} – ${s.name}`).join("; ")}</span>}</li>
              ))}</ul>
            )}
          </SectionCard>
          <SectionCard id="van-ban" title="Văn bản và phụ lục" action={d.can.addDoc ? <div className="flex flex-wrap gap-2">
            <UploadDialog target={target} mode="word" primary={!d.can.activate} /><UploadDialog target={target} mode="scan" />
            <Button asChild size="sm" variant="outline"><Link href={`/hop-dong/soan?loai=service&hd=${c.id}`}>Soạn từ mẫu</Link></Button>
          </div> : undefined}>
            <DocumentList documents={d.documents} />
          </SectionCard>
          <SectionCard id="nhac-han" title="Nhắc hạn"><ReminderList reminders={d.reminders} remindOn={d.remindOn} /></SectionCard>
        </div>
        <aside aria-label="Hoạt động">
          <div className="xl:sticky xl:top-20 xl:border-l xl:pl-5">
            <h2 className="mb-3 text-[13px] font-semibold">Hoạt động</h2>
            <ActivityTimeline entries={d.activity} users={d.userNames} />
          </div>
        </aside>
      </div>
    </div>
  );
}
