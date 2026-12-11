"use client";
import { useTransition } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { selectClass } from "@/components/patterns/schema-form";
import { Label } from "@/components/ui/label";
import { DASHBOARD_RANGE_LABEL, DASHBOARD_RANGES, DEFAULT_DASHBOARD_RANGE } from "@/lib/domain/dashboard-range";

/** Bộ chọn khoảng thời gian của biểu đồ tuân thủ – lưu trên URL (`khoang`), server dựng lại phần biểu đồ */
export function RangeSelect() {
  const [pending, startTransition] = useTransition();
  const [range, setRange] = useQueryState("khoang", parseAsStringLiteral(DASHBOARD_RANGES).withDefault(DEFAULT_DASHBOARD_RANGE).withOptions({ shallow: false, startTransition }));
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="khoang" className="text-xs text-muted-foreground">Khoảng thời gian</Label>
      <select id="khoang" aria-busy={pending || undefined} className={`${selectClass} h-8 w-auto`} value={range} onChange={(e) => void setRange(e.target.value as typeof range)}>
        {DASHBOARD_RANGES.map((r) => <option key={r} value={r}>{DASHBOARD_RANGE_LABEL[r][0]!.toUpperCase() + DASHBOARD_RANGE_LABEL[r].slice(1)}</option>)}
      </select>
    </div>
  );
}
