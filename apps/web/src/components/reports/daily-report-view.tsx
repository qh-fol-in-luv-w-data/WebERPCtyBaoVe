import { CircleCheck, Clock, ShieldCheck } from "lucide-react";
import { PatrolGrid, PatrolLegend } from "@/components/patrol/patrol-grid";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import { StatusChip } from "@/components/patterns/status-chip";
import { COMPANY } from "@/lib/domain/company";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { DailyReportData } from "@/lib/data/reports";
import { PrintButton } from "./print-button";

const SEVERITY = { low: "Thấp", medium: "Trung bình", high: "Cao" } as const;
const INCIDENT_STATUS = { open: "Đang mở", in_progress: "Đang xử lý", resolved: "Đã xử lý" } as const;

function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="scroll-mt-20 space-y-3 break-inside-avoid rounded-xl border bg-card p-4 print:border-0 print:p-0"><h2 className="text-base font-semibold">{title}</h2>{children}</section>;
}

export function DailyReportView({ data, variant, linkExpiresAt, headerExtra }: { data: DailyReportData; variant: "admin" | "client"; linkExpiresAt?: string; headerExtra?: React.ReactNode }) {
  const r = data.report;
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-4 print:border-0 print:p-0">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-10 place-items-center rounded-lg bg-sidebar text-sidebar-primary"><ShieldCheck className="size-5" /></span>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
            <h1 className="text-xl font-semibold">Báo cáo hoạt động ngày {formatDate(r.reportDate)}</h1>
            <p className="text-sm text-muted-foreground">{data.customer.name} · {data.site.name}</p>
            {linkExpiresAt && <p className="text-xs text-muted-foreground">Link xem báo cáo hiệu lực đến {formatDateTime(linkExpiresAt)}</p>}
          </div>
        </div>
        <PrintButton />
      </header>
      {headerExtra}
      <Part id="tong-hop" title="Tổng hợp tuần tra"><PatrolKpiRow summary={data.board.summary} /></Part>
      <Part id="luoi-tuan-tra" title="Lưới tuần tra"><PatrolGrid board={data.board} variant="client" /><PatrolLegend /></Part>
      <Part id="su-co" title="Sự cố">
        {data.incidents.length === 0 ? <p className="text-sm text-muted-foreground">Không có sự cố trong ngày.</p> : (
          <ul className="divide-y text-sm">{data.incidents.map((i, n) => (
            <li key={n} className="py-2"><p className="font-medium">{i.incidentType} · {formatDateTime(i.occurredAt)}</p><p>{i.description}</p>
              <p className="text-xs text-muted-foreground">Mức độ: {SEVERITY[i.severity]} · {INCIDENT_STATUS[i.status]}</p></li>
          ))}</ul>
        )}
      </Part>
      <Part id="anh" title="Ảnh tiêu biểu">
        {data.photos.length === 0 ? <p className="text-sm text-muted-foreground">Không có ảnh.</p> : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{data.photos.map((p, i) => (
            <li key={i}><figure>
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL từ kho giả */}
              <img src={p.url} alt={`Ảnh tuần tra ${p.caption}`} className="aspect-[4/3] w-full rounded-md border object-cover" />
              <figcaption className="mt-1 text-xs text-muted-foreground">{p.caption}</figcaption></figure></li>
          ))}</ul>
        )}
      </Part>
      <Part id="bao-ve" title="Bảo vệ trực tại mục tiêu">
        <ul className="grid gap-1 text-sm sm:grid-cols-2">{data.guards.map((g, i) => <li key={i}>{g.name} <span className="text-muted-foreground">– {g.role}</span></li>)}</ul>
        {variant === "admin" && <p className="text-xs text-muted-foreground">Giờ vào/ra ca có khi triển khai chấm công (đợt 3).</p>}
      </Part>
      <Part id="phe-duyet" title="Ghi chú của chỉ huy và phê duyệt">
        <p className="text-sm">{r.commanderNote ?? <span className="text-muted-foreground">Không có ghi chú.</span>}</p>
        {data.approvedByName && r.approvedAt
          ? <StatusChip tone="on-time" icon={CircleCheck} label={`Đã duyệt bởi ${data.approvedByName} lúc ${formatDateTime(r.approvedAt)}`} className="max-w-full whitespace-normal" />
          : <StatusChip tone="upcoming" icon={Clock} label="Chưa duyệt" />}
      </Part>
    </div>
  );
}
