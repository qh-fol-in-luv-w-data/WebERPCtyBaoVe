import { KpiStrip, type KpiStripItem } from "@/components/patterns/kpi-card";
import { formatNumber, formatPercent } from "@/lib/domain/format";
import type { StatusSummary } from "@/lib/domain/patrol";

/** Dải KPI tuần tra. exceptionsHref: có thì ô Bỏ sót / Không an toàn > 0 là link tới danh sách ngoại lệ.
 *  Trang báo cáo (admin và /r) không truyền: /r không được có link nội bộ, và số liệu hai bên phải giống hệt. */
export function PatrolKpiRow({ summary, exceptionsHref, context }: { summary: StatusSummary; exceptionsHref?: string; context?: string }) {
  const alertCell = (id: "missed" | "unsafe", label: string, n: number): KpiStripItem => ({
    id, label, value: formatNumber(n), tone: id, alert: n > 0, href: n > 0 ? exceptionsHref : undefined,
  });
  const items: KpiStripItem[] = [
    { id: "compliance", label: "Tuân thủ", value: formatPercent(summary.compliancePct), primary: true, context: context ?? `${formatNumber(summary.total)} lượt` },
    { id: "on-time", label: "Đúng giờ", value: formatNumber(summary.on_time), tone: "on-time" },
    { id: "late", label: "Trễ", value: formatNumber(summary.late), tone: "late" },
    alertCell("missed", "Bỏ sót", summary.missed),
    alertCell("unsafe", "Không an toàn", summary.unsafe),
    { id: "pending", label: "Chờ đồng bộ", value: formatNumber(summary.pending_sync), tone: "pending-sync" },
  ];
  const distribution = [
    { tone: "on-time" as const, label: "Đúng giờ", count: summary.on_time },
    { tone: "late" as const, label: "Trễ", count: summary.late },
    { tone: "missed" as const, label: "Bỏ sót", count: summary.missed },
    { tone: "unsafe" as const, label: "Không an toàn", count: summary.unsafe },
    { tone: "pending-sync" as const, label: "Chờ đồng bộ", count: summary.pending_sync },
  ];
  return <KpiStrip label="Tổng hợp tuần tra" items={items} distribution={distribution} />;
}
