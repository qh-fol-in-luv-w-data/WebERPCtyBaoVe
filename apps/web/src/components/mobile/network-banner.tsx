"use client";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { StatusMark } from "@/components/patterns/status-mark";
import { cn } from "@/lib/utils";
import { useQueue } from "./use-queue";

/** Băng trạng thái dính dưới phần đầu (spec 6.1): mất mạng = bộ cảnh báo vàng; chờ đồng bộ = dấu vòng nét đứt tím + chữ */
export function NetworkBanner() {
  const { online, pending } = useQueue();
  if (online && pending === 0) return null;
  return (
    <div data-testid="banner-mang" role="status"
      className={cn("sticky top-14 z-10 flex items-center gap-2 px-4 py-2 text-base",
        online ? "border-b bg-card text-foreground" : "surface-warning rounded-none border-x-0 border-t-0 text-warning-fg")}>
      {online ? <StatusMark tone="pending-sync" /> : <WifiOff aria-hidden className="size-5 shrink-0" />}
      <span className="flex-1">{online ? "Đang gửi các lượt chụp đã lưu." : "Mất kết nối. Lượt chụp được lưu trên máy và tự gửi khi có mạng."}</span>
      {pending > 0 && <Link href="/m/dong-bo" className="inline-flex min-h-12 items-center font-medium underline">{pending} lượt chờ gửi</Link>}
    </div>
  );
}
