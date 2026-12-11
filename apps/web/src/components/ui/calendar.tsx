"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
const WEEKDAY_NAMES = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"]

/** Ngày ISO yyyy-mm-dd ↔ số ngày UTC: cộng trừ ngày không lệch múi giờ */
const toDays = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000
const fromDays = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10)
export const addDaysIso = (iso: string, n: number) => fromDays(toDays(iso) + n)
const addMonthsIso = (iso: string, n: number) => {
  const y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n, d = +iso.slice(8, 10)
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10)
}
/** 0 = Thứ Hai … 6 = Chủ Nhật */
const weekdayMon = (iso: string) => (new Date(toDays(iso) * 86_400_000).getUTCDay() + 6) % 7

export function Calendar({ value, focusDate, min, max, onSelect }: { value: string; focusDate: string; min?: string; max?: string; onSelect: (iso: string) => void }) {
  const disabled = (iso: string) => Boolean((min && iso < min) || (max && iso > max))
  /** Ngày bị khóa không bao giờ nhận focus: kéo về ngày còn chọn được gần nhất */
  const clamp = (iso: string) => (min && iso < min ? min : max && iso > max ? max : iso)
  const [focused, setFocused] = React.useState(() => clamp(focusDate))
  const gridRef = React.useRef<HTMLTableElement>(null)
  // Lúc mở và khi đi bằng phím: focus theo ngày. Bấm "Tháng trước/sau": focus ở lại nút vừa bấm.
  const focusGrid = React.useRef(true)
  const monthStart = `${focused.slice(0, 7)}-01`
  const gridStart = addDaysIso(monthStart, -weekdayMon(monthStart))
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysIso(gridStart, w * 7 + d)))

  React.useEffect(() => {
    if (!focusGrid.current) return
    gridRef.current?.querySelector<HTMLButtonElement>(`button[data-date="${focused}"]`)?.focus()
  }, [focused])

  const move = (e: React.KeyboardEvent) => {
    const keys: Record<string, () => string> = {
      ArrowLeft: () => addDaysIso(focused, -1), ArrowRight: () => addDaysIso(focused, 1),
      ArrowUp: () => addDaysIso(focused, -7), ArrowDown: () => addDaysIso(focused, 7),
      Home: () => addDaysIso(focused, -weekdayMon(focused)), End: () => addDaysIso(focused, 6 - weekdayMon(focused)),
      PageUp: () => addMonthsIso(focused, -1), PageDown: () => addMonthsIso(focused, 1),
    }
    const next = keys[e.key]
    if (next) { e.preventDefault(); focusGrid.current = true; setFocused(clamp(next())) }
  }

  const [y, m] = [+focused.slice(0, 4), +focused.slice(5, 7)]
  return (
    <div className="w-[17rem] space-y-2">
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Tháng trước" onClick={() => { focusGrid.current = false; setFocused(clamp(addMonthsIso(focused, -1))) }}><ChevronLeft aria-hidden /></Button>
        <p aria-live="polite" className="text-sm font-semibold">Tháng {m} năm {y}</p>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Tháng sau" onClick={() => { focusGrid.current = false; setFocused(clamp(addMonthsIso(focused, 1))) }}><ChevronRight aria-hidden /></Button>
      </div>
      <table ref={gridRef} role="grid" aria-label={`Tháng ${m} năm ${y}`} className="w-full border-collapse text-center text-[13px]" onKeyDown={move}>
        <thead><tr>{WEEKDAYS.map((d, i) => <th key={d} scope="col" abbr={WEEKDAY_NAMES[i]} className="h-8 font-medium text-muted-foreground">{d}</th>)}</tr></thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((iso) => {
                const inMonth = iso.slice(0, 7) === focused.slice(0, 7)
                const selected = iso === value
                return (
                  <td key={iso} className="p-0.5">
                    <button type="button" data-date={iso} tabIndex={iso === focused ? 0 : -1} disabled={disabled(iso)}
                      aria-label={`${WEEKDAY_NAMES[weekdayMon(iso)]}, ${+iso.slice(8, 10)} tháng ${+iso.slice(5, 7)} năm ${iso.slice(0, 4)}`}
                      aria-pressed={selected}
                      onClick={() => onSelect(iso)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!disabled(iso)) onSelect(iso) } }}
                      className={cn("tabular size-9 rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
                        !inMonth && "text-muted-foreground", selected && "bg-primary font-semibold text-primary-foreground hover:bg-primary")}>
                      {+iso.slice(8, 10)}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
