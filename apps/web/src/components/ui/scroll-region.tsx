"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Khung cuộn cho bảng (ngang, và dọc khi có max-height). Markup lúc SSR không có role/tabIndex (ổn định hydration).
 * Sau khi mount, chỉ khi nội dung thật sự tràn (ngang hoặc dọc) mới thành
 * region có tên và có đúng một điểm dừng Tab, để bàn phím cuộn được (axe: scrollable-region-focusable).
 * Tên lấy từ `label`, hoặc từ <caption> bên trong nếu có; thiếu cả hai thì dùng tên chung
 * "Vùng cuộn bảng" để vùng tràn luôn focus được bằng bàn phím.
 */
const FALLBACK_LABEL = "Vùng cuộn bảng"
export function ScrollRegion({ label, className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = React.useState(false)
  const [captionId, setCaptionId] = React.useState<string | undefined>()
  const fallbackId = React.useId()

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    // Dung sai 1px: làm tròn subpixel không được tính là tràn
    const measure = () => setOverflowing(el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 1)
    if (!label) {
      const cap = el.querySelector("caption")
      if (cap) {
        if (!cap.id) cap.id = `${fallbackId}-cap`
        setCaptionId(cap.id)
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [label, fallbackId])

  const ariaLabel = label ?? (captionId ? undefined : FALLBACK_LABEL)
  return (
    <div
      ref={ref}
      data-slot="scroll-region"
      {...(overflowing ? { role: "region", tabIndex: 0, "aria-label": ariaLabel, "aria-labelledby": ariaLabel ? undefined : captionId } : {})}
      className={cn("relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring", className)}
    >
      {children}
    </div>
  )
}
