import Link from "next/link";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ratesForEmployee } from "@/lib/data/payroll-config";
import { formatDate, formatVnd } from "@/lib/domain/format";

/** Hồ sơ nhân viên, tab Hợp đồng & lương: đơn giá hiện hành và lịch sử (riêng người và theo chức danh) */
export function PayRateSection({ data }: { data: ReturnType<typeof ratesForEmployee> | null }) {
  if (!data) {
    return (
      <SectionCard id="don-gia" title="Đơn giá theo giờ">
        <p className="text-sm text-muted-foreground">Kế toán quản lý đơn giá. Bạn không có quyền xem.</p>
      </SectionCard>
    );
  }
  const c = data.current;
  return (
    <SectionCard id="don-gia" title="Đơn giá theo giờ" action={<Link className="text-sm text-accent-foreground hover:underline" href="/luong/cau-hinh">Sửa ở Cấu hình lương</Link>}>
      <p className="mb-3 text-sm" data-testid="don-gia-hien-hanh">
        {c ? <>Hiện hành: <strong className="tabular-nums">{formatVnd(c.hourlyRateVnd)}/giờ</strong> từ {formatDate(c.effectiveFrom)} ({c.source === "employee" ? "riêng của nhân viên" : `theo chức danh ${c.label}`})</>
          : <span className="text-warning-fg">Chưa có đơn giá áp cho hôm nay. Tính lương sẽ báo thiếu.</span>}
      </p>
      <SimpleTable caption="Lịch sử đơn giá" columns={["Áp cho", "Đơn giá", "Hiệu lực", ""]} empty="Chưa có đơn giá."
        rows={data.history.map((r) => ({ key: r.id, cells: [
          r.target === "employee" ? "Riêng nhân viên" : `Chức danh ${r.label}`, <span key="v" className="tabular-nums">{formatVnd(r.hourlyRateVnd)}/giờ</span>,
          `${formatDate(r.effectiveFrom)} – ${r.effectiveTo ? formatDate(r.effectiveTo) : "nay"}`,
          r.id === c?.id ? <StatusChip key="s" tone="on-time" label="Hiện hành" /> : null,
        ] }))} />
    </SectionCard>
  );
}
