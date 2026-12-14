import Link from "next/link";
import { ExceptionList } from "@/components/patrol/exception-list";
import { KpiStrip, type KpiStripItem } from "@/components/patterns/kpi-card";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { complianceBySite, dashboardExceptions, dashboardKpis, expiringCerts } from "@/lib/data/dashboard";
import { openAbsences } from "@/lib/data/rosters";
import type { Ctx } from "@/lib/data/types";
import type { DashboardRange } from "@/lib/domain/dashboard-range";
import { coverageNote } from "@/lib/domain/patrol";
import { formatDate, formatDateTime, formatNumber, formatPercent } from "@/lib/domain/format";
import { weekStartOf } from "@/lib/domain/time";
import { dayLabel } from "@/components/shift/shift-status";
import { CERT_STATUS_META } from "../nhan-su/status-meta";
import { ComplianceChart } from "./compliance-chart";
import { RangeSelect } from "./range-select";

/** Các phần của Tổng quan là server component riêng, bọc Suspense + PanelBoundary ở trang để có tải/lỗi riêng */

export async function KpiPanel({ ctx }: { ctx: Ctx }) {
  const d = dashboardKpis(ctx);
  const diff = d.today?.compliancePct != null && d.yesterday?.compliancePct != null ? Math.round((d.today.compliancePct - d.yesterday.compliancePct) * 10) / 10 : null;
  // Mỗi KPI chỉ có khi người dùng có quyền xem trang đích (dữ liệu null = ẩn hẳn, không hiện 0)
  const candidates: (KpiStripItem | false | null)[] = [
    d.today && { id: "compliance", label: "Tuân thủ tuần tra hôm nay", value: formatPercent(d.today.compliancePct), primary: true, href: "/tuan-tra",
      context: diff === null ? undefined : `${diff > 0 ? "+" : ""}${formatNumber(diff)} điểm · ${diff >= 0 ? "tốt" : "xấu"} so với hôm qua` },
    d.today && { id: "missed", label: "Ô bỏ sót hôm nay", value: formatNumber(d.today.missed), tone: "missed", alert: d.today.missed > 0, href: d.today.missed > 0 ? "/tuan-tra" : undefined },
    d.openIncidents !== null && { id: "incidents", label: "Sự cố đang mở", value: formatNumber(d.openIncidents), href: "/su-co" },
    d.certExpiring !== null && d.certExpired !== null && { id: "certs", label: "Chứng chỉ NVBV sắp/đã hết hạn", value: formatNumber(d.certExpiring + d.certExpired), href: "/nhan-su?f.certStatus=expiring,expired" },
    d.pendingReports !== null && { id: "pending-reports", label: "Báo cáo ngày chờ duyệt", value: formatNumber(d.pendingReports), href: "/bao-cao-ngay" },
  ];
  const items = candidates.filter((k): k is KpiStripItem => !!k);
  if (items.length === 0) return null;
  return <KpiStrip label="Chỉ số hôm nay" items={items} />;
}

export async function CompliancePanel({ ctx, range }: { ctx: Ctx; range: DashboardRange }) {
  const { range: r, bySite, coverage } = complianceBySite(ctx, range);
  if (!bySite || !coverage) return null;
  const title = `Tuân thủ tuần tra ${r.label} theo mục tiêu`;
  const note = coverageNote(coverage);
  const period = r.from === r.to ? formatDate(r.to) : `${formatDate(r.from)} – ${formatDate(r.to)}`;
  return (
    <SectionCard title={title} description={note ? `${period} · ${note}` : period} action={<RangeSelect />}>
      <ComplianceChart data={bySite} label={title} />
    </SectionCard>
  );
}

export async function ExceptionsPanel({ ctx }: { ctx: Ctx }) {
  const items = dashboardExceptions(ctx);
  if (!items) return null;
  return <SectionCard title="Ngoại lệ hôm nay"><ExceptionList items={items} hrefFor={(id) => `/tuan-tra?o=${encodeURIComponent(id)}`} /></SectionCard>;
}

export async function CertsPanel({ ctx }: { ctx: Ctx }) {
  const list = expiringCerts(ctx);
  if (!list) return null;
  return (
    <SectionCard title="Chứng chỉ nghiệp vụ bảo vệ cần gia hạn">
      {list.length === 0 ? <p className="text-sm text-muted-foreground">Không có chứng chỉ sắp hết hạn.</p> : (
        <ul className="divide-y">{list.map((e) => { const m = CERT_STATUS_META[e.status]; return (
          <li key={e.employeeId} className="flex items-center justify-between gap-2 py-2 text-sm">
            <Link className="hover:underline" href={`/nhan-su/${e.employeeId}?tab=dao-tao`}>{e.name} <span className="font-mono text-xs text-muted-foreground">{e.code}</span></Link>
            <span className="flex items-center gap-2"><span className="text-muted-foreground">{e.expiry ? formatDate(e.expiry) : ""}</span><StatusChip size="sm" tone={m.tone} icon={m.icon} label={m.label} /></span>
          </li>); })}</ul>
      )}
    </SectionCard>
  );
}

export function PanelSkeleton({ label, className = "h-48" }: { label: string; className?: string }) {
  return <div role="status" aria-label={`Đang tải ${label}`}><Skeleton className={`w-full rounded-xl ${className}`} /></div>;
}

/** Ca vắng quá 24 giờ chưa có người thay (luật P8). Không có ca nào thì ẩn hẳn. */
export async function OverdueAbsencesPanel({ ctx }: { ctx: Ctx }) {
  const list = openAbsences(ctx).filter((a) => a.overdue);
  if (list.length === 0) return null;
  return (
    <SectionCard id="ca-vang-qua-han" title={`Ca vắng chưa có người thay (${list.length})`} description="Công ty cam kết có người thay trong 24 giờ.">
      <ul className="divide-y text-sm">{list.map(({ assignment: a, siteName }) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
          <span className="min-w-0"><Link className="font-medium text-accent-foreground underline" href={`/phan-ca/${a.siteId}/${weekStartOf(a.shiftDate)}`}>{siteName}</Link>
            {` · ${dayLabel(a.shiftDate)} · ${a.templateCode} ${a.timeLabel} · ${a.employeeName}`}
            <span className="block text-[13px] text-muted-foreground">Đánh vắng lúc {a.absentAt ? formatDateTime(a.absentAt) : "—"}</span></span>
          <StatusChip tone="missed" label="Quá 24 giờ" />
        </li>
      ))}</ul>
    </SectionCard>
  );
}
