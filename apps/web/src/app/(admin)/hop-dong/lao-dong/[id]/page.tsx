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
import { getLaborContract, LABOR_TYPE_LABEL } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { formatDate } from "@/lib/domain/format";
import { ReminderList } from "../../reminder-list";

export const metadata = { title: "Hợp đồng lao động" };
const link = "font-medium text-accent-foreground hover:underline";

export default async function LaborContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.labor.read");
  const d = guardPage(() => getLaborContract(ctx, decodeURIComponent(id)));
  const c = d.contract;
  const target = { type: "labor" as const, id: c.id };
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong?tab=lao-dong" className="text-accent-foreground underline">Hợp đồng</Link><span className="text-muted-foreground"> / {c.contractNo}</span></nav>
      <RecordHeader title={`HĐ ${c.contractNo}`} subtitle={<><Link className={link} href={`/nhan-su/${d.employee.id}?tab=hop-dong-luong`}>{d.employee.code} · {d.employee.name}</Link> · {LABOR_TYPE_LABEL[c.laborType]}<span className="mt-1 block text-[13px]">{PROPOSED_NOTE}</span></>}
        chips={<StatusChip {...CONTRACT_PHASE_META[d.phase]} />}
        stats={[{ id: "hieu-luc", label: "Hiệu lực", value: `${formatDate(c.effectiveFrom)} – ${c.effectiveTo ? formatDate(c.effectiveTo) : "không thời hạn"}` }]} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <SectionCard id="tong-quan" title="Tổng quan">
            <DefinitionList items={[
              { label: "Người lao động", value: `${d.employee.code} · ${d.employee.name}` }, { label: "Chức danh", value: d.employee.jobTitle }, { label: "Người sử dụng lao động", value: d.companyName },
              { label: "Loại hợp đồng", value: LABOR_TYPE_LABEL[c.laborType] }, { label: "Ngày ký", value: formatDate(c.signedDate) },
              { label: "Hiệu lực từ", value: formatDate(c.effectiveFrom) }, { label: "Hết hạn", value: c.effectiveTo ? formatDate(c.effectiveTo) : "Không thời hạn" },
              { label: "Báo trước", value: `${c.noticeDays} ngày` },
            ]} />
          </SectionCard>
          <SectionCard id="van-ban" title="Văn bản và phụ lục" action={d.can.addDoc ? <div className="flex flex-wrap gap-2">
            <UploadDialog target={target} mode="word" primary /><UploadDialog target={target} mode="scan" />
            <Button asChild size="sm" variant="outline"><Link href={`/hop-dong/soan?loai=labor&hd=${c.id}`}>Soạn từ mẫu</Link></Button>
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
