import Link from "next/link";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { COMPONENT_KIND_LABEL, FORMULA_STATUS_META } from "@/components/payroll/payroll-status";
import { getCtx } from "@/lib/data/context";
import { lockedThrough } from "@/lib/data/payroll-guard";
import { ASSUMPTION_NOTE, listComponents, listFormulas, listPayRates } from "@/lib/data/payroll-config";
import { formatDate, formatDateTime, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { addDays, toVnDate } from "@/lib/domain/time";
import { ActivateFormulaButton, ComponentDialog, ComponentToggle, FormulaDialog, FormulaTester, PayRateDialog } from "../config-actions";

export const metadata = { title: "Cấu hình lương" };

const TABS = { "": "Đơn giá", "cong-thuc": "Công thức", khoan: "Khoản lương" } as const;
type Tab = keyof typeof TABS;

export default async function PayrollConfigPage({ searchParams }: { searchParams: Promise<{ tab?: string; dt?: string }> }) {
  const { tab: rawTab, dt } = await searchParams;
  const ctx = await getCtx("payroll.read");
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : "";
  const manage = can(ctx.user, "payroll.manage");
  const target = dt === "employee" || dt === "job_title" ? dt : "";
  const through = lockedThrough(ctx.db);
  const formulas = tab === "cong-thuc" ? listFormulas(ctx) : [];
  const active = formulas.find((f) => f.status === "active");
  const firstOpen = ctx.db.payrollPeriods.filter((p) => p.status !== "locked").map((p) => p.startDate).sort()[0] ?? (through ? addDays(through, 1) : toVnDate(ctx.now));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/luong" className="text-accent-foreground underline">Kỳ lương</Link><span className="text-muted-foreground"> / Cấu hình</span></nav>
      <PageHeader proposed title="Cấu hình lương" description={ASSUMPTION_NOTE} />
      <LinkTabs label="Cấu hình" tabs={(Object.keys(TABS) as Tab[]).map((t) => ({ href: `/luong/cau-hinh${t ? `?tab=${t}` : ""}`, label: TABS[t], active: tab === t }))} />

      {tab === "" && (() => {
        const rates = listPayRates(ctx, { target });
        const employees = ctx.db.employees.filter((e) => e.status !== "terminated" || (firstOpen && (e.terminationDate ?? "") >= firstOpen)).sort((a, b) => a.code.localeCompare(b.code)).map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` }));
        const jobTitles = [...new Set(ctx.db.employees.map((e) => e.jobTitle))].sort((a, b) => a.localeCompare(b, "vi"));
        return (
          <SectionCard id="don-gia" title="Đơn giá theo giờ" description="Mới nhất trước. Đơn giá bắt đầu trong kỳ đã khóa không sửa được."
            action={manage ? <PayRateDialog employees={employees} jobTitles={jobTitles} minDate={through} /> : undefined}>
            <div className="mb-3"><UrlSelect param="dt" label="Áp cho" value={target} allLabel="Tất cả" options={[{ value: "employee", label: "Riêng từng người" }, { value: "job_title", label: "Theo chức danh" }]} /></div>
            <SimpleTable caption="Đơn giá" columns={["Áp cho", "Đơn giá", "Hiệu lực", "Trạng thái", "Người nhập"]} empty="Chưa có đơn giá nào."
              rows={rates.map((r) => ({ key: r.id, cells: [
                <span key="a"><span className="block">{r.label}</span><span className="text-xs text-muted-foreground">{r.target === "employee" ? "Riêng nhân viên" : "Chức danh"}</span></span>,
                <span key="v" className="tabular-nums">{formatVnd(r.hourlyRateVnd)}/giờ</span>,
                `${formatDate(r.effectiveFrom)} – ${r.effectiveTo ? formatDate(r.effectiveTo) : "nay"}`,
                <span key="s" className="flex flex-wrap gap-1">{r.current && <StatusChip tone="on-time" label="Hiện hành" />}{r.locked && <StatusChip tone="upcoming" label="Đã vào kỳ khóa" />}</span>,
                r.createdByName,
              ] }))} />
          </SectionCard>
        );
      })()}

      {tab === "cong-thuc" && (
        <>
          <SectionCard id="phien-ban" title="Phiên bản công thức" description="Chỉ một phiên bản đang dùng. Tính kỳ nào dùng phiên bản đang dùng lúc tính; phiếu lưu lại phiên bản đã dùng."
            action={manage ? <FormulaDialog current={active?.expression ?? ""} /> : undefined}>
            <SimpleTable caption="Phiên bản" columns={["Phiên bản", "Tên", "Biểu thức", "Trạng thái", "Hiệu lực từ", "Người tạo", ""]} empty="Chưa có công thức."
              rows={formulas.map((f) => ({ key: f.id, cells: [
                `${f.code} v${f.version}`, f.name, <code key="e" className="block min-w-[16rem] whitespace-normal break-all text-xs">{f.expression}</code>,
                <StatusChip key="s" {...FORMULA_STATUS_META[f.status]} />, f.effectiveFrom ? formatDate(f.effectiveFrom) : "—",
                <span key="u"><span className="block">{f.createdByName}</span><span className="text-xs text-muted-foreground">{formatDateTime(f.createdAt)}</span></span>,
                manage && f.status === "draft" && firstOpen ? <ActivateFormulaButton key="k" id={f.id} version={f.version} from={firstOpen} /> : null,
              ] }))} />
          </SectionCard>
          <SectionCard id="thu" title="Thử công thức" description="Nhập số giờ và đơn giá để xem kết quả. Không lưu gì.">
            <FormulaTester initial={active?.expression ?? ""} />
          </SectionCard>
        </>
      )}

      {tab === "khoan" && (
        <SectionCard id="khoan" title="Khoản lương" description="Khoản dùng khi nhập điều chỉnh. Bảo hiểm và thuế là khoản Công ty tự tạo; hệ thống không tính hộ."
          action={manage ? <ComponentDialog /> : undefined}>
          <SimpleTable caption="Khoản lương" columns={["Mã", "Tên", "Loại", "Đã dùng", "Trạng thái", ""]} empty="Chưa có khoản nào."
            rows={listComponents(ctx).map((c) => ({ key: c.id, cells: [
              <code key="c" className="text-xs">{c.code}</code>, c.name, COMPONENT_KIND_LABEL[c.kind], `${c.usedCount} lần`,
              <StatusChip key="s" tone={c.active ? "on-time" : "missed"} label={c.active ? "Đang dùng" : "Ngừng dùng"} />,
              manage && c.kind !== "earning" ? <ComponentToggle key="t" id={c.id} name={c.name} active={c.active} /> : null,
            ] }))} />
        </SectionCard>
      )}
    </>
  );
}
