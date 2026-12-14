import { CircleCheck, Plus } from "lucide-react";
import { ActionItemList } from "@/components/patterns/action-item-list";
import { INCIDENT_STATUS_META, SEVERITY_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { PrintButton } from "@/components/reports/print-button";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getIncident } from "@/lib/data/incidents";
import { guardPage } from "@/lib/data/page-guard";
import { isActive } from "@/lib/domain/action-item";
import { formatDateTime } from "@/lib/domain/format";
import { addDays, toVnDate } from "@/lib/domain/time";
import { assignIncidentActionAction, resolveIncidentAction } from "../actions";

export const metadata = { title: "Chi tiết sự cố" };

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("incident.read");
  const d = guardPage(() => getIncident(ctx, decodeURIComponent(id)));
  const i = d.incident;
  const x = i.details;
  const open = d.items.filter(isActive).length;
  const none = "Không ghi nhận";
  const assign = d.can.assign && (
    <FormDialog title="Giao thêm việc" description={`${d.code} · ${d.siteName}`} trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Giao thêm việc</Button>}>
      <SchemaForm schemaKey="actionItem" submitLabel="Giao việc" successMessage="Đã giao việc khắc phục" action={assignIncidentActionAction.bind(null, i.id)}
        defaults={{ title: "", description: "", assigneeUserId: d.defaultAssigneeId, dueDate: addDays(toVnDate(ctx.now), 3) }}
        fields={[
          { name: "title", label: "Nội dung việc", type: "text", required: true, span: 6 }, { name: "description", label: "Mô tả", type: "textarea" },
          { name: "assigneeUserId", label: "Người xử lý", type: "select", required: true, options: d.assignees }, { name: "dueDate", label: "Hạn xử lý", type: "date", required: true },
        ]} />
    </FormDialog>
  );
  // Mỗi sự cố có sẵn một việc (Q5). Nút chính là đóng sự cố, chỉ có khi mọi việc đã xong
  const resolve = d.can.resolve && (open > 0
    ? <p className="self-center text-[13px] text-muted-foreground">Còn {open} việc chưa xong nên chưa đóng được sự cố.</p>
    : (
      <FormDialog title="Đóng sự cố" description={`${d.code} · ${d.siteName}`} trigger={<Button variant="default"><CircleCheck aria-hidden className="size-4" />Đóng sự cố</Button>}>
        <SchemaForm schemaKey="resolveIncident" submitLabel="Đóng sự cố" successMessage="Đã đóng sự cố" action={resolveIncidentAction.bind(null, i.id)} defaults={{ resolution: "" }}
          fields={[{ name: "resolution", label: "Kết quả xử lý", type: "textarea", required: true }]} />
      </FormDialog>
    ));
  const header = (
    <RecordHeader title={`${d.code} – ${i.incidentType}`} subtitle={<>{d.siteName} · {d.customerName}</>}
      chips={<><StatusChip {...INCIDENT_STATUS_META[i.status]} /><StatusChip {...SEVERITY_META[i.severity]} /></>}
      stats={[
        { id: "xay-ra", label: "Xảy ra lúc", value: formatDateTime(i.occurredAt) }, { id: "nguoi-bao", label: "Người báo", value: d.reporterName },
        { id: "viec", label: "Việc khắc phục", value: `${d.items.length - open}/${d.items.length} xong`, href: "#theo-doi" },
      ]}
      actions={<span className="no-print contents">{resolve}{assign}<PrintButton label="In biên bản" /></span>} />
  );
  const record = (<>
    <SectionCard id="thong-tin-chung" title="Thông tin chung"><DefinitionList items={[
      { label: "Loại sự cố", value: i.incidentType }, { label: "Mức độ", value: SEVERITY_META[i.severity].label }, { label: "Xảy ra lúc", value: formatDateTime(i.occurredAt) },
      { label: "Mục tiêu", value: d.siteName }, { label: "Địa chỉ", value: d.siteAddress }, { label: "Điểm", value: d.pointName ?? "Ngoài điểm tuần tra" }, { label: "Dự án", value: d.projectName },
      { label: "Người báo", value: d.reporterName }, { label: "Nguồn", value: i.submissionId ? "Lượt tuần tra trên app" : "Báo trên web" },
    ]} /></SectionCard>
    <SectionCard id="dien-bien" title="Diễn biến"><p className="text-sm whitespace-pre-line">{x?.narrative ?? i.description}</p></SectionCard>
    {x && <SectionCard id="nguoi-lien-quan" title="Người liên quan, nhân chứng"><DefinitionList items={[{ label: "Người liên quan", value: x.personsInvolved || none }, { label: "Người chứng kiến", value: x.witnesses || none }]} /></SectionCard>}
    {x && <SectionCard id="thiet-hai" title="Thiệt hại & xử lý"><DefinitionList items={[
      { label: "Thiệt hại", value: x.damage || none }, { label: "Việc đã làm tại chỗ", value: x.actionsTaken || none }, { label: "Cơ quan đã báo", value: x.authoritiesNotified || none },
    ]} /></SectionCard>}
    {(d.photoUrls.length > 0 || (x && x.attachments.length > 0)) && (
      <SectionCard id="anh-tep" title="Ảnh, tệp" description={x && x.attachments.length > 0 ? "Bản demo chỉ lưu tên tệp." : undefined}>
        {d.photoUrls.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-3">
            {d.photoUrls.map((u, k) => (
              <li key={k}>
                {/* eslint-disable-next-line @next/next/no-img-element -- ảnh giả dạng data URL */}
                <img src={u} alt={`Ảnh hiện trường ${k + 1}`} className="w-full rounded-md border" />
              </li>
            ))}
          </ul>
        )}
        {x && x.attachments.length > 0 && <ul className="list-disc pl-5 text-sm">{x.attachments.map((f) => <li key={f}>{f}</li>)}</ul>}
      </SectionCard>
    )}
    <SectionCard id="theo-doi" title="Theo dõi khắc phục"><ActionItemList items={d.items} empty="Chưa có việc nào cho sự cố này." /></SectionCard>
    {i.status === "resolved" && <SectionCard id="ket-qua" title="Kết quả xử lý"><DefinitionList items={[{ label: "Kết quả", value: i.resolution ?? "Đã xử lý tại chỗ" }, { label: "Đóng lúc", value: i.resolvedAt ? formatDateTime(i.resolvedAt) : null }]} /></SectionCard>}
    <div aria-hidden className="mt-10 hidden grid-cols-2 gap-8 text-center text-sm print:grid"><p>Người lập biên bản<br />(ký, ghi rõ họ tên)</p><p>Đại diện mục tiêu<br />(ký, ghi rõ họ tên)</p></div>
  </>);
  return <RecordLayout header={header} tabs={[{ value: "bien-ban", label: "Biên bản", content: record }]} activity={d.activity} users={d.userNames} />;
}
