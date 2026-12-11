import type { StatTileData } from "@/components/patterns/stat-tile";
import type { DailyReportData, LinkRow } from "@/lib/data/reports";
import { formatNumber } from "@/lib/domain/format";

/** Ô số liệu báo cáo ngày (chỉ trang quản trị). Neo # trỏ tới id các phần của DailyReportView và khung link. */
export function reportStats(data: Pick<DailyReportData, "incidents" | "photos" | "guards">, links: Pick<LinkRow, "state">[]): StatTileData[] {
  const incidents = data.incidents.length;
  return [
    { id: "su-co", label: "Sự cố", value: formatNumber(incidents), href: "#su-co", tone: incidents > 0 ? "warning" : "default" },
    { id: "anh", label: "Ảnh tiêu biểu", value: formatNumber(data.photos.length), href: "#anh" },
    { id: "bao-ve", label: "Bảo vệ trực", value: formatNumber(data.guards.length), href: "#bao-ve" },
    { id: "link-con-hieu-luc", label: "Link còn hiệu lực", value: formatNumber(links.filter((l) => l.state === "active").length), href: "#link-gui-kh" },
  ];
}
