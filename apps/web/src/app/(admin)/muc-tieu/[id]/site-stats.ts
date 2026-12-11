import type { StatTileData } from "@/components/patterns/stat-tile";
import type { SiteDetail } from "@/lib/data/sites";
import { formatNumber, formatPercent } from "@/lib/domain/format";

/** Ô số liệu trang mục tiêu (plan Task 4, theo quy tắc spec 5.1). Chỉ dùng dữ liệu getSiteDetail đã trả về. */
export function siteStats(d: Pick<SiteDetail, "site" | "points" | "compliance7d" | "staff" | "reports">): StatTileData[] {
  const pending = d.reports.filter((r) => r.status === "draft").length;
  return [
    { id: "diem-tuan-tra", label: "Điểm tuần tra", value: formatNumber(d.points.length), href: "?tab=tuan-tra" },
    { id: "tuan-thu-7-ngay", label: "Tuân thủ 7 ngày", value: d.compliance7d === null ? null : formatPercent(d.compliance7d), href: `/tuan-tra?muc-tieu=${d.site.id}` },
    { id: "nhan-su-dieu-dong", label: "Nhân sự đang điều động", value: formatNumber(d.staff.length), href: "?tab=nhan-su" },
    { id: "bao-cao-cho-duyet", label: "Báo cáo chờ duyệt", value: formatNumber(pending), href: "?tab=bao-cao", tone: pending > 0 ? "warning" : "default" },
  ];
}
