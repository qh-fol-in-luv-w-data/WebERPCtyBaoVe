import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { INCIDENT_STATUS_META, SEVERITY_META, WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm, type FieldSpec } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { getCompany } from "@/lib/data/settings";
import { guardPage } from "@/lib/data/page-guard";
import { getSiteDetail } from "@/lib/data/sites";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { coverageNote } from "@/lib/domain/patrol";
import { can } from "@/lib/domain/permissions";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { weekLabel } from "@/lib/domain/weekly-report";
import { addPatrolPointAction } from "../actions";
import { projectItems } from "./project-items";
import { ScheduleForm } from "./schedule-form";
import { siteStats } from "./site-stats";

export const metadata = { title: "Chi tiết mục tiêu" };

const POINT_FIELDS: FieldSpec[] = [
  { name: "name", label: "Tên điểm tuần tra", type: "text", required: true },
  { name: "instruction", label: "Hướng dẫn tại điểm", type: "textarea", required: true, hint: "Bảo vệ thấy hướng dẫn này trên app khi chụp." },
];
const DAY_LABEL = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const REPORT_STATUS = { draft: "Nháp", approved: "Đã duyệt", sent: "Đã gửi KH" } as const;

export default async function SiteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("site.read");
  const d = guardPage(() => getSiteDetail(ctx, id));
  const tomorrow = addDays(toVnDate(ctx.now), 1);
  const header = (
    <RecordHeader title={d.site.name} subtitle={<><span className="font-mono">{d.site.code}</span> · {d.customer.name}</>}
      stats={siteStats(d).map((t) => t.id === "tuan-thu-7-ngay" ? { ...t, hint: coverageNote(d.coverage7d) ?? undefined } : t)}
      actions={<Button asChild variant="outline"><Link href={`/tuan-tra?muc-tieu=${d.site.id}`}>Xem lưới tuần tra</Link></Button>} />
  );
  const tabs = [
    { value: "tong-quan", label: "Tổng quan", content: (<>
      <SectionCard id="vi-tri" title="Vị trí"><DefinitionList items={[{ label: "Địa chỉ", value: d.site.address }, { label: "Tọa độ", value: `${d.site.lat}, ${d.site.lng}`, mono: true }, { label: "Chi nhánh", value: d.branch.name }, { label: "Chỉ huy", value: d.commanderName }]} /></SectionCard>
      <SectionCard id="lien-he-tai-cho" title="Liên hệ tại chỗ">
        <SimpleTable caption="Người liên hệ" columns={["Họ tên", "Chức vụ", "Điện thoại", "Email", "Nhận báo cáo ngày"]} empty="Chưa có người liên hệ."
          rows={d.contacts.map((c) => ({ key: c.id, cells: [c.fullName, c.jobTitle, c.phone, c.email, c.receiveDailyReport ? "Có" : "Không"] }))} />
      </SectionCard>
      <SectionCard id="du-an" title="Dự án áp dụng"><DefinitionList items={projectItems(d.project)} /></SectionCard>
    </>) },
    { value: "tuan-tra", label: "Tuần tra", content: (<>
      <SectionCard id="diem-tuan-tra" title="Điểm tuần tra" action={d.can.configure ? (
        <FormDialog title="Thêm điểm tuần tra" trigger={<Button variant="link" size="sm" className="h-7 px-0"><Plus aria-hidden className="size-3.5" />Thêm điểm tuần tra</Button>}>
          <SchemaForm schemaKey="patrolPoint" fields={POINT_FIELDS} defaults={{ name: "", instruction: "" }} action={addPatrolPointAction.bind(null, d.site.id)} submitLabel="Lưu điểm tuần tra" successMessage="Đã thêm điểm tuần tra" />
        </FormDialog>) : undefined}>
        <SimpleTable caption="Điểm tuần tra" columns={["Mã", "Tên", "Hướng dẫn", "Trạng thái"]} empty="Chưa có điểm tuần tra."
          rows={d.points.map((p) => ({ key: p.id, cells: [<span key="c" className="font-mono">{p.code}</span>, p.name, p.instruction, p.active ? "Đang dùng" : "Ngưng"] }))} />
      </SectionCard>
      <SectionCard id="lich-tuan-tra" title="Lịch tuần tra" action={d.can.configure ? (
        <FormDialog title="Thêm lịch tuần tra" size="sheet" trigger={<Button variant="link" size="sm" className="h-7 px-0"><Plus aria-hidden className="size-3.5" />Thêm lịch tuần tra</Button>}>
          <ScheduleForm siteId={d.site.id} tomorrow={tomorrow} defaultGrace={getCompany(ctx.db).defaultGraceMinutes} points={d.points.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))} checklists={d.checklists.map((c) => ({ value: c.id, label: c.name }))} />
        </FormDialog>) : undefined}>
        <SimpleTable caption="Lịch tuần tra" columns={["Điểm", "Ngày", "Cửa sổ giờ", "Chu kỳ", "Ân hạn", "Ảnh tối thiểu", "Checklist", "Hiệu lực"]} empty="Chưa có lịch tuần tra."
          rows={d.schedules.map((s) => ({ key: s.id, cells: [s.pointName, s.daysOfWeek.length === 7 ? "Mọi ngày" : s.daysOfWeek.map((x) => DAY_LABEL[x]).join(", "), `${s.windowStart}–${s.windowEnd}`, `${s.intervalMinutes} phút`, `${s.graceMinutes} phút`, String(s.minPhotos), s.checklistName, `${formatDate(s.effectiveFrom)} – ${s.effectiveTo ? formatDate(s.effectiveTo) : "…"}`] }))} />
      </SectionCard>
      <SectionCard id="checklist" title="Checklist">
        {d.checklists.map((c) => (
          <div key={c.id} className="space-y-1"><p className="text-sm font-medium">{c.name} (phiên bản {c.version})</p>
            <ol className="list-decimal pl-5 text-sm">{c.items.map((it) => <li key={it.id}>{it.content}{it.required ? "" : " (không bắt buộc)"}</li>)}</ol></div>
        ))}
      </SectionCard>
    </>) },
    { value: "nhan-su", label: "Nhân sự", content: (<>
      <SectionCard id="dang-dieu-dong" title="Đang điều động">
        <SimpleTable caption="Nhân sự đang điều động" columns={["Mã NV", "Họ tên", "Vai trò", "Từ ngày"]} empty="Chưa có nhân sự."
          rows={d.staff.map((s) => ({ key: s.employeeId, cells: [<span key="c" className="font-mono">{s.code}</span>, <Link key="n" className="underline" href={`/nhan-su/${s.employeeId}`}>{s.name}</Link>, s.role, formatDate(s.since)] }))} />
      </SectionCard>
      {can(ctx.user, "shift.read") && (() => {
        const today = toVnDate(ctx.now);
        const week = weekStartOf(today);
        const rules = ctx.db.staffing.filter((r) => r.siteId === d.site.id && (r.effectiveTo === null || r.effectiveTo >= today)).length;
        return (
          <SectionCard id="dinh-bien" title="Định biên ca trực" description="Định biên nhập và theo dõi cùng lịch trực tuần ở Phân ca."
            action={<Link className="text-sm font-medium text-accent-foreground hover:underline" href={`/phan-ca/${d.site.id}/${week}#dinh-bien`}>Mở định biên ở Phân ca</Link>}>
            <p className="text-sm text-muted-foreground">{rules > 0 ? `Mục tiêu đang có ${rules} quy tắc định biên theo ca.` : "Chưa có định biên. Thêm ở Phân ca để lịch tự cảnh báo thiếu người."}</p>
          </SectionCard>
        );
      })()}
    </>) },
    { value: "bao-cao", label: "Báo cáo", content: (<>
      <SectionCard id="bao-cao-ngay" title="Báo cáo ngày">
        <SimpleTable caption="Báo cáo ngày" columns={["Ngày", "Trạng thái", ""]} empty="Chưa có báo cáo."
          rows={d.reports.map((r) => ({ key: r.id, cells: [formatDate(r.reportDate), REPORT_STATUS[r.status], <Link key="l" className="underline" href={`/bao-cao-ngay/${r.id}`}>Mở báo cáo</Link>] }))} />
      </SectionCard>
      {d.weeklyReports && <SectionCard id="bao-cao-tuan" title="Báo cáo tuần">
        <SimpleTable caption="Báo cáo tuần" columns={["Tuần", "Trạng thái", ""]} empty="Chưa có báo cáo tuần."
          rows={d.weeklyReports.map((r) => ({ key: r.id, cells: [weekLabel(r.weekStart), <StatusChip key="s" {...WEEKLY_STATE_META[r.status]} />, <Link key="l" className="underline" href={`/bao-cao-tuan/${r.id}`}>Mở báo cáo</Link>] }))} />
      </SectionCard>}
      {d.incidents && <SectionCard id="su-co" title="Sự cố">
        <SimpleTable caption="Sự cố" columns={["Xảy ra lúc", "Mức độ", "Trạng thái", ""]} empty="Chưa ghi nhận sự cố."
          rows={d.incidents.map((i) => ({ key: i.id, cells: [formatDateTime(i.occurredAt), <StatusChip key="m" {...SEVERITY_META[i.severity]} />, <StatusChip key="s" {...INCIDENT_STATUS_META[i.status]} />, <Link key="l" className="underline" href={`/su-co/${i.id}`}>Mở sự cố</Link>] }))} />
      </SectionCard>}
    </>) },
  ];
  return <RecordLayout header={header} tabs={tabs} activity={d.activity} users={d.userNames} />;
}
