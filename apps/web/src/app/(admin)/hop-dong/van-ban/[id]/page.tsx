import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { CONTRACT_TYPE_LABEL, DOC_KIND_LABEL, DOC_SOURCE_LABEL, DOC_STATUS_META, fileSize } from "@/components/contract/contract-status";
import { ContractCompareView } from "@/components/contract/compare-view";
import { ScanViewer } from "@/components/contract/scan-viewer";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PageHeader } from "@/components/patterns/page-header";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getDocument } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { formatDateTime } from "@/lib/domain/format";
import { ApproveDocumentButton } from "../../contract-actions";

export const metadata = { title: "Văn bản hợp đồng" };

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.read");
  const d = guardPage(() => getDocument(ctx, decodeURIComponent(id)));
  const doc = d.doc;
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm">
        <Link href="/hop-dong" className="text-accent-foreground underline">Hợp đồng</Link><span className="text-muted-foreground"> / </span>
        <Link href={d.contract.href} className="text-accent-foreground underline">{d.contract.contractNo}</Link><span className="text-muted-foreground"> / {doc.title} v{doc.version}</span>
      </nav>
      <PageHeader proposed title={`${doc.title} · v${doc.version}`} description={`${CONTRACT_TYPE_LABEL[d.contract.type]} ${d.contract.contractNo} · ${d.contract.partyName}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <StatusChip {...DOC_STATUS_META[doc.status]} />
          {doc.contentMarkdown !== null && <Button asChild variant="outline"><a href={`/api/hop-dong/van-ban/${doc.id}/docx`} download>Tải Word (.docx)</a></Button>}
          {d.can.print && <Button asChild variant="outline"><Link href={`/hop-dong/van-ban/${doc.id}/in`}>Bản in</Link></Button>}
          {d.can.editDraft && <Button asChild variant={d.can.approve && !d.can.approveBlock ? "outline" : "default"}><Link href={`/hop-dong/soan?sua=${doc.id}`}>Điền tiếp bản nháp</Link></Button>}
          {d.can.approve && !d.can.approveBlock && <ApproveDocumentButton id={doc.id} title={doc.title} />}
        </div>} />
      {d.can.approve && d.can.approveBlock && (
        <p role="status" data-testid="chan-duyet" className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{d.can.approveBlock}
        </p>
      )}
      {doc.warnings.length > 0 && (
        <ul aria-label="Cảnh báo chuyển đổi" className="space-y-1 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
          {doc.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      <SectionCard id="noi-dung" title={doc.contentMarkdown !== null ? "Nội dung" : "Bản scan lưu trữ"}>
        {doc.contentMarkdown !== null ? (
          <div className="space-y-4">
            {d.extracted && d.extracted.fieldsFound.length > 0 && (
              <div className="rounded-md border bg-muted/30 p-3" data-testid="thong-tin-trich-xuat">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Thông tin nhận diện từ văn bản</p>
                <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {d.extracted.fieldsFound.map((f) => (
                    <div key={f.key} className="flex items-baseline gap-1.5">
                      <dt className="text-xs text-muted-foreground">{f.label}:</dt>
                      <dd className="font-medium">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <ContractCompareView markdown={doc.contentMarkdown} siblingScans={d.siblingScans} />
          </div>
        ) : d.hasFileData && d.fileUrl && d.fileMime ? (
          <ScanViewer url={d.fileUrl} mime={d.fileMime} title={`${doc.title} · v${doc.version}`} fileName={doc.file?.name ?? `${doc.title}.pdf`} />
        ) : (
          <p className="text-sm text-muted-foreground">Bản scan không có nội dung chữ. Xem tệp gốc ở hồ sơ giấy hoặc nơi lưu của công ty.</p>
        )}
      </SectionCard>
      <SectionCard id="thong-tin" title="Thông tin văn bản">
        <DefinitionList items={[
          { label: "Loại", value: DOC_KIND_LABEL[doc.kind] }, { label: "Nguồn", value: DOC_SOURCE_LABEL[doc.source] },
          ...(d.templateName ? [{ label: "Mẫu", value: d.templateName }] : []),
          { label: "Người tạo", value: `${d.createdByName} · ${formatDateTime(doc.createdAt)}` },
          { label: "Người duyệt", value: d.approvedByName && doc.approvedAt ? `${d.approvedByName} · ${formatDateTime(doc.approvedAt)}` : "Chưa duyệt" },
          { label: "Tệp gốc", value: doc.file ? `${doc.file.name} (${fileSize(doc.file.sizeBytes)})` : "Không có (văn bản soạn trong hệ thống)" },
          ...(doc.file ? [{ label: "Mã kiểm tra SHA-256", value: doc.file.sha256, mono: true }] : []),
        ]} />
        {doc.file && d.hasFileData && d.fileUrl ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {doc.source === "upload_scan" && (
              <Button asChild size="sm" variant="outline"><a href={d.fileUrl} target="_blank" rel="noopener noreferrer">Mở tệp trong tab mới</a></Button>
            )}
            <Button asChild size="sm" variant="outline"><a href={`${d.fileUrl}?tai=1`} download={doc.file.name}>Tải tệp gốc</a></Button>
          </div>
        ) : doc.file ? (
          <p className="mt-3 text-[13px] text-muted-foreground">Bản demo không lưu tệp gốc, chỉ lưu tên, cỡ và mã kiểm tra.</p>
        ) : null}
      </SectionCard>
      <SectionCard id="hoat-dong" title="Hoạt động"><ActivityTimeline entries={d.activity} users={d.userNames} /></SectionCard>
    </div>
  );
}
