import { CircleCheck, CircleX, Clock, CloudUpload, Gauge, TriangleAlert } from "lucide-react";
import { KpiCard } from "@/components/patterns/kpi-card";
import { formatNumber, formatPercent } from "@/lib/domain/format";
import type { StatusSummary } from "@/lib/domain/patrol";

export function PatrolKpiRow({ summary }: { summary: StatusSummary }) {
  const items = [
    { id: "compliance", label: "Tuân thủ", value: formatPercent(summary.compliancePct), icon: Gauge },
    { id: "on-time", label: "Đúng giờ", value: formatNumber(summary.on_time), icon: CircleCheck },
    { id: "late", label: "Trễ", value: formatNumber(summary.late), icon: Clock },
    { id: "missed", label: "Bỏ sót", value: formatNumber(summary.missed), icon: CircleX },
    { id: "unsafe", label: "Không an toàn", value: formatNumber(summary.unsafe), icon: TriangleAlert },
    { id: "pending", label: "Chờ đồng bộ", value: formatNumber(summary.pending_sync), icon: CloudUpload },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {items.map((i) => <div key={i.id} data-testid={`kpi-${i.id}`}><KpiCard label={i.label} value={i.value} icon={i.icon} /></div>)}
    </div>
  );
}
