"use client"

import * as React from "react"
import { CalendarDays, CircleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatDate } from "@/lib/domain/format"
import { isRealDate, toVnDate } from "@/lib/domain/time"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"

export const DATE_INVALID_MESSAGE = "Ngày không hợp lệ"

/** "05/03/2026", "5/3/2026" hoặc "2026-03-05" → "2026-03-05"; rỗng → ""; chưa đủ hoặc sai → null */
export function parseViDate(text: string): string | null {
  const t = text.trim()
  if (t === "") return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return isRealDate(t) ? t : null
  const vi = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)
  if (!vi) return null
  const iso = `${vi[3]}-${vi[2]!.padStart(2, "0")}-${vi[1]!.padStart(2, "0")}`
  return isRealDate(iso) ? iso : null
}

/** Tự chèn "/" khi gõ: "05032026" → "05/03/2026", "5/3/2026" giữ nguyên. Có "-" (dán ISO) thì giữ nguyên. */
export function maskViDate(raw: string): string {
  if (raw.includes("-")) return raw.slice(0, 10)
  const parts = raw.replace(/[^\d/]/g, "").split("/")
  if (parts.length === 1) {
    const d = parts[0]!.slice(0, 8)
    if (d.length <= 2) return d
    return d.length <= 4 ? `${d.slice(0, 2)}/${d.slice(2)}` : `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
  }
  if (parts.length === 2) {
    const [day, rest] = parts as [string, string]
    return rest.length > 2 ? `${day}/${rest.slice(0, 2)}/${rest.slice(2, 6)}` : `${day}/${rest}`
  }
  return `${parts[0]}/${parts[1]}/${parts.slice(2).join("").slice(0, 4)}`
}

export interface DateInputProps {
  id: string
  value: string
  onChange: (iso: string) => void
  onBlur?: () => void
  name?: string
  min?: string
  max?: string
  disabled?: boolean
  inputRef?: React.Ref<HTMLInputElement>
  className?: string
  /** Có thì DateInput không tự hiện lỗi mà báo lên nơi gọi, để Field hiện một chỗ lỗi duy nhất */
  onErrorChange?: (message: string | null) => void
  "aria-invalid"?: boolean
  "aria-describedby"?: string
  "aria-required"?: boolean
}

export function DateInput({ id, value, onChange, onBlur, name, min, max, disabled, inputRef, className, onErrorChange, ...aria }: DateInputProps) {
  const [text, setText] = React.useState(() => (value ? formatDate(value) : ""))
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const lastEmitted = React.useRef(value)

  const report = (msg: string | null) => { setError(msg); onErrorChange?.(msg) }

  // Giá trị đổi từ ngoài (reset form, gán bằng code) → hiển thị lại dạng dd/mm/yyyy và xóa lỗi, báo cả nơi gọi
  const syncFromOutside = React.useEffectEvent((next: string) => {
    if (next === lastEmitted.current) return
    lastEmitted.current = next
    setText(next ? formatDate(next) : "")
    report(null)
  })
  React.useEffect(() => { syncFromOutside(value) }, [value])
  const emit = (iso: string) => { if (iso !== lastEmitted.current) { lastEmitted.current = iso; onChange(iso) } }
  const rangeError = (iso: string) =>
    min && iso < min ? `Chọn ngày từ ${formatDate(min)} trở đi` : max && iso > max ? `Chọn ngày đến hết ${formatDate(max)}` : null

  const onType = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = maskViDate(e.target.value)
    setText(next)
    const iso = parseViDate(next)
    emit(iso ?? "") // như <input type="date">: chưa đủ hoặc sai thì giá trị là ""
    if (error && iso !== null && !(iso && rangeError(iso))) report(null)
  }
  const check = (iso: string | null) => (iso === null ? DATE_INVALID_MESSAGE : iso ? rangeError(iso) : null)
  const onLeave = () => {
    const iso = parseViDate(text)
    if (iso) setText(formatDate(iso))
    report(check(iso))
    onBlur?.()
  }
  // Enter trong ô (gửi form ngầm) khi ngày sai: báo lỗi ngay và không cho gửi
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return
    const msg = check(parseViDate(text))
    if (msg) { e.preventDefault(); report(msg) }
  }
  const pick = (iso: string) => {
    lastEmitted.current = iso
    setText(formatDate(iso))
    onChange(iso)
    report(rangeError(iso))
    setOpen(false)
  }

  const errorId = `${id}-ngay-loi`
  const showOwnError = Boolean(error) && !onErrorChange
  const describedBy = [aria["aria-describedby"], showOwnError ? errorId : null].filter(Boolean).join(" ") || undefined
  const today = toVnDate(new Date())
  const focusDate = parseViDate(text) || value || (min && today < min ? min : max && today > max ? max : today)

  return (
    <div className={cn("grid gap-1.5", className)}>
      <div className="relative">
        <input
          id={id} ref={inputRef} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/yyyy" maxLength={10}
          value={text} onChange={onType} onBlur={onLeave} onKeyDown={onKeyDown} disabled={disabled}
          aria-invalid={aria["aria-invalid"] || Boolean(error) || undefined} aria-describedby={describedBy} aria-required={aria["aria-required"]}
          data-slot="input"
          className="tabular h-10 w-full min-w-0 rounded-md border border-input bg-card pr-10 pl-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 aria-invalid:border-destructive md:text-sm"
        />
        {/* name nằm ở ô ẩn mang giá trị ISO, như <input type="date"> cũ khi gửi form gốc */}
        {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Chọn ngày" disabled={disabled}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <CalendarDays aria-hidden className="size-4" />
            </button>
          </PopoverTrigger>
          {/* Lịch tự đặt focus vào ngày đang chọn, nên chặn focus mặc định của Popover */}
          <PopoverContent align="end" className="w-auto p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
            <Calendar value={parseViDate(text) || value} focusDate={focusDate} min={min} max={max} onSelect={pick} />
          </PopoverContent>
        </Popover>
      </div>
      {showOwnError && <p id={errorId} role="alert" className="flex items-center gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="size-4 shrink-0" />{error}</p>}
    </div>
  )
}
