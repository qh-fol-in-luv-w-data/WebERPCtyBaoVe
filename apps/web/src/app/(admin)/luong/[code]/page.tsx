import Link from "next/link";
import { AlertTriangle, CheckCircle2, Download } from "lucide-react";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { COMPONENT_KIND_LABEL, hoursNumber, PAYROLL_STATUS_META, periodLabel } from "@/components/payroll/payroll-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPeriod, LOCK_CONFIRM, PERIOD_RANGE, type PeriodChecks } from "@/lib/data/payroll";
import { formatDate, formatDateTime, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { ATTENDANCE_STATUS_META } from "../../cham-cong/attendance-status";
import { AdjustmentDialog, CalculateButton, LockButton, RemoveAdjustmentButton } from "../period-actions";

export const metadata = { title: "Chi tiết kỳ lương" };

const TABS = { "": "Bảng lương", "dieu-chinh": "Điều chỉnh", "kiem-tra": "Kiểm tra trước khi khóa", "nhat-ky": "Nhật ký" } as const;
type Tab = keyof typeof TABS;
const money = (n: number) => <span className="tabular-nums whitespace-nowrap">{formatVnd(n)}</span>;

function lockReason(c: PeriodChecks, endDate: string): string {
  if (!c.calculated) return "Tính lương trước khi khóa kỳ.";
  if (c.pendingTotal > 0) return `Còn ${c.pendingTotal} bản chấm công chưa duyệt lương.`;
  if (c.missingRates.length > 0) return `Còn ${c.missingRates.length} nhân viên thiếu đơn giá.`;
  if (c.stale) return "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa.";
  if (!c.periodEnded) return `Chưa qua ngày cuối kỳ (${formatDate(endDate)}).`;
  return "";
}

function CheckItem({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      {ok ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-status-on-time-mark" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-late-mark" />}
      <span><span className="sr-only">{ok ? "Đạt: " : "Chưa đạt: "}</span>{children}</span>
    </li>
  );
}

export default async function PeriodPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ code }, { tab: rawTab }] = await Promise.all([params, searchParams]);
  const ctx = await getCtx("payroll.read");
  const d = guardPage(() => getPeriod(ctx, decodeURIComponent(code)));
  const p = d.period, c = d.checks;
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : "";
  const manage = can(ctx.user, "payroll.manage");
  const open = p.status !== "locked";
  const reason = lockReason(c, p.endDate);
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/luong" className="text-accent-foreground underline">Kỳ lương</Link><span className="text-muted-foreground"> / {p.code}</span></nav>
      <PageHeader proposed title={`Kỳ lương ${periodLabel(p.code)}`}
        description={`${PERIOD_RANGE(p)} · chốt công ${formatDate(p.cutoffDate)}${p.calculatedAt ? ` · tính lúc ${formatDateTime(p.calculatedAt)}` : ""}${p.lockedAt ? ` · khóa lúc ${formatDateTime(p.lockedAt)}` : ""}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <StatusChip {...PAYROLL_STATUS_META[p.status]} />
          {manage && d.rows.length > 0 && (
            <>
              <Button asChild variant="outline"><a href={`/api/xuat/bang-luong?ky=${p.code}&dinh_dang=xlsx`} download><Download aria-hidden className="size-4" />Xuất Excel</a></Button>
              <Button asChild variant="outline"><a href={`/api/xuat/bang-luong?ky=${p.code}`} download><Download aria-hidden className="size-4" />Xuất CSV</a></Button>
            </>
          )}
          {manage && open && <CalculateButton code={p.code} recalc={p.status === "calculated"} />}
          {manage && p.status === "calculated" && <LockButton code={p.code} canLock={c.canLock} reason={reason} description={LOCK_CONFIRM} />}
        </div>} />
      {c.stale && <p role="status" className="rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm text-warning-fg">Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa.</p>}
      <KpiStrip label="Tổng của kỳ" items={[
        { id: "thuc-linh", label: "Tổng thực lĩnh", value: formatVnd(d.totals.netVnd), primary: true },
        { id: "so-nguoi", label: "Số người", value: String(d.totals.people) },
        { id: "thu-nhap", label: "Tổng thu nhập", value: formatVnd(d.totals.grossVnd) },
        { id: "khau-tru", label: "Tổng khấu trừ", value: formatVnd(d.totals.deductionVnd) },
      ]} />
      <LinkTabs label="Nội dung kỳ" tabs={(Object.keys(TABS) as Tab[]).map((t) => ({
        href: `/luong/${p.code}${t ? `?tab=${t}` : ""}`, label: TABS[t], active: tab === t,
        count: t === "dieu-chinh" ? d.adjustments.length : t === "kiem-tra" ? c.pendingTotal + c.missingRates.length + (c.calculated && !c.stale ? 0 : 1) + (c.periodEnded ? 0 : 1) : undefined,
      }))} />

      {tab === "" && (
        <SimpleTable caption={`Bảng thanh toán tiền lương ${periodLabel(p.code)}`} empty={p.status === "open" ? "Chưa tính lương kỳ này." : "Kỳ này không có phiếu lương nào."}
          columns={["STT", "Mã NV", "Họ tên", "Giờ thường", "Giờ đêm", "Giờ làm thêm", "Giờ lễ", "Lương giờ công", "Phụ cấp", "Tổng thu nhập", "Khấu trừ", "Thực lĩnh"]}
          rows={d.rows.map((r, i) => ({ key: r.payslipId, cells: [
            String(i + 1), r.employeeCode,
            <Link key="n" href={`/luong/phieu/${r.payslipId}`} className="text-accent-foreground hover:underline">{r.employeeName}</Link>,
            hoursNumber(r.minutes.regular), hoursNumber(r.minutes.night), hoursNumber(r.minutes.overtime), hoursNumber(r.minutes.holiday),
            money(r.hourlyPayVnd), money(r.allowanceVnd), money(r.grossVnd), money(r.deductionVnd), <strong key="t">{money(r.netVnd)}</strong>,
          ] }))} />
      )}

      {tab === "dieu-chinh" && (
        <SectionCard id="dieu-chinh" title="Điều chỉnh của kỳ" description="Phụ cấp và khấu trừ nhập tay. BHXH, thuế là khoản do Công ty tự tạo, hệ thống không tính hộ."
          action={manage && open ? <AdjustmentDialog code={p.code} employees={d.employeeOptions} components={d.componentOptions} lockedPeriods={d.lockedPeriods} /> : undefined}>
          <SimpleTable caption="Điều chỉnh" columns={["Nhân viên", "Khoản", "Loại", "Số tiền", "Nội dung", "Người nhập", ""]} empty="Kỳ này chưa có điều chỉnh."
            rows={d.adjustments.map((a) => ({ key: a.id, cells: [
              <span key="n"><span className="block">{a.employeeName}</span><span className="text-xs text-muted-foreground">{a.employeeCode}</span></span>,
              a.componentName, COMPONENT_KIND_LABEL[a.kind], money(a.amountVnd),
              <span key="g" className="block min-w-[12rem] whitespace-normal">{a.note}{a.sourcePeriodCode && <span className="block text-xs text-muted-foreground">Sửa cho kỳ {a.sourcePeriodCode}</span>}</span>,
              <span key="u"><span className="block">{a.createdByName}</span><span className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</span></span>,
              manage && open ? <RemoveAdjustmentButton key="x" id={a.id} label={`${a.componentName} ${formatVnd(a.amountVnd)} của ${a.employeeName}`} /> : null,
            ] }))} />
        </SectionCard>
      )}

      {tab === "kiem-tra" && (
        <SectionCard id="kiem-tra" title="Kiểm tra trước khi khóa" description="Khóa kỳ khi cả bốn mục đạt.">
          <ul className="space-y-3 text-sm" data-testid="kiem-tra">
            <CheckItem ok={c.periodEnded}>
              {c.periodEnded ? `Đã qua ngày cuối kỳ (${formatDate(p.endDate)}).` : `Chưa qua ngày cuối kỳ (${formatDate(p.endDate)}).`}
            </CheckItem>
            <CheckItem ok={c.pendingTotal === 0}>
              {c.pendingTotal === 0 ? "Mọi bản chấm công trong kỳ đã duyệt lương hoặc bị từ chối." : <>Còn {c.pendingTotal} bản chấm công chưa duyệt lương: {c.pending.map((x) => `${x.count} ${ATTENDANCE_STATUS_META[x.status].label.toLowerCase()}`).join(", ")}. <Link href={`/cham-cong?tu=${p.startDate}&den=${p.endDate}`} className="text-accent-foreground underline">Mở chấm công</Link></>}
            </CheckItem>
            <CheckItem ok={c.missingRates.length === 0}>
              {c.missingRates.length === 0 ? "Mọi nhân viên có công đều có đơn giá." : <>
                {c.missingRates.length} nhân viên thiếu đơn giá: {c.missingRates.map((m) => `${m.code} ${m.name}`).join(", ")}. <Link href="/luong/cau-hinh" className="text-accent-foreground underline">Thêm đơn giá</Link>
              </>}
            </CheckItem>
            <CheckItem ok={c.calculated && !c.stale}>
              {!c.calculated ? "Chưa tính lương." : c.stale ? "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa." : p.status === "locked" ? "Kỳ đã khóa." : "Dữ liệu không đổi từ lần tính gần nhất."}
            </CheckItem>
          </ul>
        </SectionCard>
      )}

      {tab === "nhat-ky" && (
        <SimpleTable caption="Nhật ký kỳ lương" columns={["Lúc", "Người làm", "Việc"]} empty="Chưa có thao tác nào."
          rows={d.activity.map((a) => ({ key: a.id, cells: [formatDateTime(a.occurredAt), a.userId ? d.userNames[a.userId] ?? "" : "Hệ thống", a.summary] }))} />
      )}
    </>
  );
}
