import { CircleCheck, Clock } from "lucide-react";
import { PatrolGrid, PatrolLegend } from "@/components/patrol/patrol-grid";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCompany } from "@/lib/data/settings";
import { getDb } from "@/lib/mock/store";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { DailyReportData } from "@/lib/data/reports";
import { PrintButton } from "./print-button";

const SEVERITY = { low: "Thấp", medium: "Trung bình", high: "Cao" } as const;
const INCIDENT_STATUS = { open: "Đang mở", in_progress: "Đang xử lý", resolved: "Đã xử lý" } as const;

function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="scroll-mt-20 space-y-3 break-inside-avoid border-t pt-5"><h2 className="text-group">{title}</h2>{children}</section>;
}

export function DailyReportView({ data, variant, linkExpiresAt, headerExtra }: { data: DailyReportData; variant: "admin" | "client"; linkExpiresAt?: string; headerExtra?: React.ReactNode }) {
  const company = getCompany(getDb());
  const r = data.report;
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{company.name}</p>
          <h1 className="text-title">Báo cáo hoạt động ngày {formatDate(r.reportDate)}</h1>
          <p className="text-sm text-muted-foreground">{data.customer.name} · {data.site.name}</p>
          {linkExpiresAt && <p className="text-xs text-muted-foreground">Link xem báo cáo hiệu lực đến {formatDateTime(linkExpiresAt)}</p>}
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
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">{data.photos.map((p, i) => (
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
          ? (
            <div data-print-keep-color className="inline-flex max-w-full items-start gap-2 rounded-lg border border-status-on-time-mark px-3 py-2 text-sm whitespace-normal">
              <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-status-on-time-mark" />
              <span>{`Đã duyệt bởi ${data.approvedByName} lúc ${formatDateTime(r.approvedAt)}`}</span>
            </div>
          )
          : <StatusChip tone="upcoming" icon={Clock} label="Chưa duyệt" />}
      </Part>
    </div>
  );
}
