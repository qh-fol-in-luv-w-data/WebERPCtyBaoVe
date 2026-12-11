import Link from "next/link";
import { FileClock, Gauge, ShieldAlert, Siren, CircleX } from "lucide-react";
import { ExceptionList } from "@/components/patrol/exception-list";
import { KpiCard } from "@/components/patterns/kpi-card";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { complianceBySite, dashboardExceptions, dashboardKpis, expiringCerts } from "@/lib/data/dashboard";
import type { Ctx } from "@/lib/data/types";
import type { DashboardRange } from "@/lib/domain/dashboard-range";
import { coverageNote } from "@/lib/domain/patrol";
import { formatDate, formatNumber, formatPercent } from "@/lib/domain/format";
import { CERT_STATUS_META } from "../nhan-su/status-meta";
import { ComplianceChart } from "./compliance-chart";
import { RangeSelect } from "./range-select";

/** Các phần của Tổng quan là server component riêng, bọc Suspense + PanelBoundary ở trang để có tải/lỗi riêng */

export async function KpiPanel({ ctx }: { ctx: Ctx }) {
  const d = dashboardKpis(ctx);
  const diff = d.today?.compliancePct != null && d.yesterday?.compliancePct != null ? Math.round((d.today.compliancePct - d.yesterday.compliancePct) * 10) / 10 : null;
  // Mỗi KPI chỉ có khi người dùng có quyền xem trang đích (dữ liệu null = ẩn hẳn, không hiện 0)
  const kpis = [
    d.today && { id: "compliance", label: "Tuân thủ tuần tra hôm nay", value: formatPercent(d.today.compliancePct), icon: Gauge, href: "/tuan-tra",
      delta: diff === null ? undefined : { value: `${diff > 0 ? "+" : ""}${formatNumber(diff)} điểm`, direction: diff > 0 ? "up" as const : diff < 0 ? "down" as const : "flat" as const, good: diff >= 0 } },
    d.today && { id: "missed", label: "Ô bỏ sót hôm nay", value: formatNumber(d.today.missed), icon: CircleX, href: "/tuan-tra" },
    d.openIncidents !== null && { id: "incidents", label: "Sự cố đang mở", value: formatNumber(d.openIncidents), icon: Siren, href: "/su-co" },
    d.certExpiring !== null && d.certExpired !== null && { id: "certs", label: "Chứng chỉ NVBV sắp/đã hết hạn", value: formatNumber(d.certExpiring + d.certExpired), icon: ShieldAlert, href: "/nhan-su?f.certStatus=expiring,expired" },
    d.pendingReports !== null && { id: "pending-reports", label: "Báo cáo ngày chờ duyệt", value: formatNumber(d.pendingReports), icon: FileClock, href: "/bao-cao-ngay" },
  ].filter((k) => !!k);
  if (kpis.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {kpis.map((k) => <div key={k.id} data-testid={`kpi-${k.id}`}><KpiCard label={k.label} value={k.value} icon={k.icon} href={k.href} delta={"delta" in k ? k.delta : undefined} /></div>)}
    </div>
  );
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
