"use client";
import Link from "next/link";
import { CloudUpload, WifiOff } from "lucide-react";
import { useQueue } from "./use-queue";

export function NetworkBanner() {
  const { online, pending } = useQueue();
  if (online && pending === 0) return null;
  return (
    <div data-testid="banner-mang" role="status" className={online ? "flex items-center gap-2 bg-status-pending-sync-bg px-4 py-2 text-sm text-status-pending-sync-fg" : "flex items-center gap-2 bg-status-late-bg px-4 py-2 text-sm text-status-late-fg"}>
      {online ? <CloudUpload aria-hidden className="size-4 shrink-0" /> : <WifiOff aria-hidden className="size-4 shrink-0" />}
      <span className="flex-1">{online ? "Đang gửi các lượt chụp đã lưu." : "Mất kết nối. Lượt chụp được lưu trên máy và tự gửi khi có mạng."}</span>
      {pending > 0 && <Link href="/m/dong-bo" className="inline-flex min-h-11 items-center font-medium underline">{pending} lượt chờ gửi</Link>}
    </div>
  );
}
