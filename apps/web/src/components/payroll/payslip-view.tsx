import { DefinitionList } from "@/components/patterns/section-card";
import { formatDate, formatDateTime, formatVnd } from "@/lib/domain/format";
import type { PayslipDetail } from "@/lib/data/payslips";
import type { PayslipLine } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { hoursNumber, periodLabel } from "./payroll-status";

function Block({ id, title, children, className }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={`${id}-title`} data-testid={`phieu-${id}`} className={cn("space-y-2 border-b border-border pb-4 last:border-0 print:break-inside-avoid", className)}>
      <h2 id={`${id}-title`} className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Lines({ lines, empty, total, totalLabel, negative, hasMultipliers }: { lines: PayslipLine[]; empty: string; total: number; totalLabel: string; negative?: boolean; hasMultipliers?: boolean }) {
  if (lines.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <tbody>
        {lines.map((l, n) => (
          <tr key={n} className="align-top">
            <td className="py-1 pr-3">
              <span className="block">{l.description}</span>
              {l.quantity !== null && l.unitAmountVnd !== null && (
                <span className="block text-xs text-muted-foreground">
                  {hasMultipliers && l.componentCode === "LUONG_GIO"
                    ? `${l.quantity.toLocaleString("vi-VN")} giờ · đơn giá cơ bản ${formatVnd(l.unitAmountVnd)}/giờ`
                    : `${l.quantity.toLocaleString("vi-VN")} giờ × ${formatVnd(l.unitAmountVnd)}`}
                </span>
              )}
            </td>
            <td className="py-1 text-right tabular-nums whitespace-nowrap">{negative ? "−" : ""}{formatVnd(l.amountVnd)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr className="border-t border-border font-medium"><th scope="row" className="py-1 pr-3 text-left">{totalLabel}</th><td className="py-1 text-right tabular-nums">{negative ? "−" : ""}{formatVnd(total)}</td></tr></tfoot>
    </table>
  );
}

/**
 * Phiếu lương theo spec giao diện 6.7: đầu phiếu → giờ công → thu nhập → khấu trừ → thực lĩnh → căn cứ tính (thu gọn).
 * Dùng chung cho web (/luong/phieu/[id]) và app bảo vệ (/m/phieu-luong/[id]).
 */
export function PayslipView({ detail: d, variant }: { detail: PayslipDetail; variant: "web" | "app" }) {
  const gross = [...d.earnings, ...d.allowances];
  const hasMultipliers = d.minutes.night + d.minutes.overtime + d.minutes.holiday > 0;
  return (
    <article aria-label={`Phiếu lương ${periodLabel(d.periodCode)}`} className={cn("space-y-4 rounded-lg border border-border bg-card p-4 print:border-0 print:p-0", variant === "web" && "max-w-3xl sm:p-6")}>
      <Block id="dau-phieu" title="Phiếu lương">
        <p className="text-xs text-muted-foreground">{d.company.name} · Hotline: {d.company.hotline}</p>
        <p className="text-lg font-semibold">{d.employee.name}</p>
        <DefinitionList items={[
          { label: "Mã nhân viên", value: d.employee.code },
          { label: "Kỳ lương", value: `${periodLabel(d.periodCode)} (${formatDate(d.periodStart)} – ${formatDate(d.periodEnd)})` },
          { label: "Chức danh", value: d.employee.jobTitle },
          { label: "Mục tiêu", value: d.employee.siteNames.join(", ") || "—" },
        ]} />
      </Block>
      <Block id="gio-cong" title="Giờ công">
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {([["regular", "Giờ thường"], ["night", "Giờ đêm"], ["overtime", "Giờ làm thêm"], ["holiday", "Giờ lễ"]] as const).map(([k, label]) => (
            <div key={k} className="rounded-md bg-muted/50 p-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{hoursNumber(d.minutes[k])}</dd></div>
          ))}
        </dl>
      </Block>
      <Block id="thu-nhap" title="Thu nhập"><Lines lines={gross} empty="Không có khoản thu nhập." total={d.grossVnd} totalLabel="Tổng thu nhập" hasMultipliers={hasMultipliers} /></Block>
      <Block id="khau-tru" title="Khấu trừ"><Lines lines={d.deductions} empty="Không có khoản khấu trừ." total={d.deductionVnd} totalLabel="Tổng khấu trừ" negative /></Block>
      <Block id="thuc-linh" title="Thực lĩnh">
        <p className="text-3xl font-bold tabular-nums" data-testid="thuc-linh">{formatVnd(d.netVnd)}</p>
      </Block>
      <Block id="can-cu" title="Căn cứ tính">
        <details className="text-sm">
          <summary className={cn("cursor-pointer text-accent-foreground", variant === "app" && "py-3.5 text-base")}>Xem đơn giá và công thức đã dùng</summary>
          <div className="mt-2 space-y-2">
            <ul className="list-disc space-y-1 pl-5">
              {d.rateSnapshot.map((r) => <li key={r.rateId}>Đơn giá {formatVnd(r.hourlyRateVnd)}/giờ từ {formatDate(r.effectiveFrom)} ({r.source === "employee" ? "riêng của nhân viên" : "theo chức danh"})</li>)}
              {d.rateSnapshot.length === 0 && <li>Không có giờ công trong kỳ.</li>}
            </ul>
            <p>Công thức {d.formulaSnapshot.code} phiên bản {d.formulaSnapshot.version}: <code className="break-all rounded bg-muted px-1">{d.formulaSnapshot.expression}</code></p>
            <p className="text-muted-foreground">Tính lúc {formatDateTime(d.calculatedAt)}.</p>
          </div>
        </details>
      </Block>
    </article>
  );
}
