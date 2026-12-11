import type { StatTileData, StatTone } from "@/components/patterns/stat-tile";
import type { EmployeeDetail } from "@/lib/data/employees";
import type { CertStatus } from "@/lib/domain/employee";
import { formatDate } from "@/lib/domain/format";

/** Ngưỡng lấy từ certStatus của domain (≤ 30 ngày → expiring, quá hạn → expired) */
export function certTone(status: CertStatus): StatTone {
  return status === "expired" ? "danger" : status === "expiring" ? "warning" : "default";
}

type Input = Pick<EmployeeDetail, "site" | "tenure" | "certStatus" | "guardCert" | "rewards" | "disciplines">;

/** Ô số liệu hồ sơ nhân sự theo bảng spec 5.1. Chỉ dùng dữ liệu trang đã nạp. */
export function employeeStats(d: Input): StatTileData[] {
  return [
    { id: "dang-truc", label: "Đang trực tại", value: d.site?.name, href: d.site ? `/muc-tieu/${d.site.id}` : undefined },
    { id: "tham-nien", label: "Thâm niên", value: d.tenure },
    {
      id: "chung-chi", label: "Chứng chỉ NVBV", href: "?tab=dao-tao", tone: certTone(d.certStatus),
      value: d.guardCert ? (d.guardCert.expiryDate ? `Hết hạn ${formatDate(d.guardCert.expiryDate)}` : "Không thời hạn") : null,
    },
    { id: "khen-thuong-ky-luat", label: "Khen thưởng · kỷ luật", value: `${d.rewards.length} · ${d.disciplines.length}`, href: "?tab=khen-thuong-ky-luat" },
  ];
}
