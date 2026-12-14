import Link from "next/link";
import { CONTRACT_TYPE_LABEL, TEMPLATE_STATUS_META } from "@/components/contract/contract-status";
import { MarkdownView } from "@/components/contract/markdown-view";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getTemplate, placeholderLabel } from "@/lib/data/contract-templates";
import { guardPage } from "@/lib/data/page-guard";
import { formatDateTime } from "@/lib/domain/format";
import { ApproveTemplateButton, TemplateDialog } from "../../contract-actions";

export const metadata = { title: "Mẫu hợp đồng" };
const link = "font-medium text-accent-foreground hover:underline";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.read");
  const d = guardPage(() => getTemplate(ctx, decodeURIComponent(id)));
  const t = d.template;
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong?tab=mau" className="text-accent-foreground underline">Mẫu hợp đồng</Link><span className="text-muted-foreground"> / {t.code} v{t.version}</span></nav>
      <PageHeader proposed title={`${t.name} · v${t.version}`} description={`${t.code} · ${CONTRACT_TYPE_LABEL[t.contractType]}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <StatusChip {...TEMPLATE_STATUS_META[t.status]} />
          {d.can.compose && <Button asChild variant="outline"><Link href={`/hop-dong/soan?mau=${t.id}`}>Soạn từ mẫu này</Link></Button>}
          {d.can.edit && t.status !== "retired" && !d.draftOfCode && <TemplateDialog edit={{ id: t.id, code: t.code, contractType: t.contractType, name: t.name, body: t.body, status: t.status }} />}
          {d.can.approve && <ApproveTemplateButton id={t.id} code={t.code} version={t.version} />}
        </div>} />
      {d.can.edit && d.draftOfCode && t.status !== "draft" && (
        <p className="text-sm text-muted-foreground">Mẫu này đang có <Link className={link} href={`/hop-dong/mau/${d.draftOfCode}`}>bản nháp chờ duyệt</Link>. Sửa ở bản nháp đó.</p>
      )}
      <SectionCard id="cho-dien" title={`Chỗ điền (${t.placeholders.length})`}>
        <ul className="flex flex-wrap gap-2 text-sm">{t.placeholders.map((k) => <li key={k} className="rounded-md border px-2 py-1"><span className="font-mono text-xs">{`{{${k}}}`}</span> · {placeholderLabel(k)}</li>)}</ul>
      </SectionCard>
      <SectionCard id="noi-dung" title="Nội dung mẫu"><MarkdownView markdown={t.body} className="mx-auto max-w-3xl" /></SectionCard>
      <SectionCard id="phien-ban" title="Các phiên bản">
        <SimpleTable caption="Các phiên bản" columns={["Phiên bản", "Trạng thái", "Người tạo", "Ngày duyệt", "Đã dùng"]} empty="Chưa có."
          rows={d.versions.map((v) => ({ key: v.id, cells: [
            v.id === t.id ? `v${v.version} (đang xem)` : <Link key="v" className={link} href={`/hop-dong/mau/${v.id}`}>v{v.version}</Link>,
            <StatusChip key="s" {...TEMPLATE_STATUS_META[v.status]} />, `${v.createdByName} · ${formatDateTime(v.createdAt)}`, v.approvedAt ? formatDateTime(v.approvedAt) : "—", String(v.usedCount),
          ] }))} />
      </SectionCard>
      <SectionCard id="hoat-dong" title="Hoạt động"><ActivityTimeline entries={d.activity} users={d.userNames} /></SectionCard>
    </div>
  );
}
