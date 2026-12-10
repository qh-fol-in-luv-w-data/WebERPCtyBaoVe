import Link from "next/link";
import { FileClock, Gauge, ShieldAlert, Siren, CircleX } from "lucide-react";
import { ExceptionList } from "@/components/patrol/exception-list";
import { KpiCard } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { dashboardData } from "@/lib/data/dashboard";
import { formatDate, formatNumber, formatPercent } from "@/lib/domain/format";
import { CERT_STATUS_META } from "../nhan-su/status-meta";
import { ComplianceChart } from "./compliance-chart";

export const metadata = { title: "Tổng quan" };

export default async function DashboardPage() {
  const ctx = await getCtx("dashboard.read");
  const d = dashboardData(ctx);
  const diff = d.today.compliancePct !== null && d.yesterday.compliancePct !== null ? Math.round((d.today.compliancePct - d.yesterday.compliancePct) * 10) / 10 : null;
  const kpis = [
    { id: "compliance", label: "Tuân thủ tuần tra hôm nay", value: formatPercent(d.today.compliancePct), icon: Gauge, href: "/tuan-tra",
      delta: diff === null ? undefined : { value: `${diff > 0 ? "+" : ""}${formatNumber(diff)} điểm`, direction: diff > 0 ? "up" as const : diff < 0 ? "down" as const : "flat" as const, good: diff >= 0 } },
    { id: "missed", label: "Ô bỏ sót hôm nay", value: formatNumber(d.today.missed), icon: CircleX, href: "/tuan-tra" },
    { id: "incidents", label: "Sự cố đang mở", value: formatNumber(d.openIncidents), icon: Siren, href: "/su-co" },
    { id: "certs", label: "Chứng chỉ NVBV sắp/đã hết hạn", value: formatNumber(d.certExpiring + d.certExpired), icon: ShieldAlert, href: "/nhan-su?f.certStatus=expiring,expired" },
    { id: "pending-reports", label: "Báo cáo ngày chờ duyệt", value: formatNumber(d.pendingReports), icon: FileClock, href: "/bao-cao-ngay" },
  ];
  return (
    <>
      <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => <div key={k.id} data-testid={`kpi-${k.id}`}><KpiCard label={k.label} value={k.value} icon={k.icon} href={k.href} delta={k.delta} /></div>)}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <SectionCard title="Tuân thủ tuần tra hôm qua theo mục tiêu"><ComplianceChart data={d.bySite} /></SectionCard>
        <SectionCard title="Ngoại lệ hôm nay"><ExceptionList items={d.exceptions} hrefFor={(id) => `/tuan-tra?o=${encodeURIComponent(id)}`} /></SectionCard>
      </div>
      <SectionCard title="Chứng chỉ nghiệp vụ bảo vệ cần gia hạn">
        {d.expiringList.length === 0 ? <p className="text-sm text-muted-foreground">Không có chứng chỉ sắp hết hạn.</p> : (
          <ul className="divide-y">{d.expiringList.map((e) => { const m = CERT_STATUS_META[e.status]; return (
            <li key={e.employeeId} className="flex items-center justify-between gap-2 py-2 text-sm">
              <Link className="hover:underline" href={`/nhan-su/${e.employeeId}?tab=dao-tao`}>{e.name} <span className="font-mono text-xs text-muted-foreground">{e.code}</span></Link>
              <span className="flex items-center gap-2"><span className="text-muted-foreground">{e.expiry ? formatDate(e.expiry) : ""}</span><StatusChip size="sm" tone={m.tone} icon={m.icon} label={m.label} /></span>
            </li>); })}</ul>
        )}
      </SectionCard>
    </>
  );
}
