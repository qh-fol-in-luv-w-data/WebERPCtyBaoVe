"use client";
import { CircleCheck, CircleX, CloudUpload, DatabaseZap, KeyRound } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/patterns/status-chip";
import { useQueue } from "@/components/mobile/use-queue";
import { useQueueOwner } from "@/components/mobile/queue-owner";
import { flushQueue } from "@/lib/client/offline-queue";
import { formatDateTime } from "@/lib/domain/format";

export function QueueList() {
  const ownerId = useQueueOwner();
  const { items, online, ready, storageError, pending, otherPending } = useQueue();
  if (storageError) return <p role="alert" data-testid="loi-bo-nho" className="flex items-start gap-2 rounded-xl border border-destructive bg-destructive/10 p-3 text-sm text-destructive"><DatabaseZap aria-hidden className="mt-0.5 size-4 shrink-0" />Không đọc được bộ nhớ trên máy — các lượt chụp sẽ không lưu được khi mất mạng.</p>;
  if (!ready) return <p className="text-sm text-muted-foreground">Đang đọc hàng đợi…</p>;
  const other = otherPending > 0 && <p data-testid="hang-doi-khac" className="rounded-xl border bg-card p-3 text-sm text-muted-foreground">Có {otherPending} lượt chụp thuộc tài khoản khác — đăng nhập đúng tài khoản để gửi.</p>;
  if (items.length === 0) return <>{other}<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Không có lượt chụp nào lưu trên máy trong 24 giờ qua.</p></>;
  return (
    <div className="space-y-3">
      {other}
      {pending > 0 && <Button className="h-12 w-full" disabled={!online} onClick={() => void flushQueue(ownerId)}><CloudUpload aria-hidden className="size-4" />{online ? "Gửi ngay" : "Chờ có mạng để gửi"}</Button>}
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.clientId} data-testid="muc-hang-doi" data-state={it.state} className="space-y-1 rounded-xl border bg-card p-3">
            <p className="font-medium">{it.pointLabel}</p>
            <p className="text-sm text-muted-foreground">Chụp lúc {formatDateTime(it.capturedAt)}</p>
            {it.state === "pending" && !it.authRequired && <StatusChip size="sm" tone="pending-sync" icon={CloudUpload} label="Chờ gửi" />}
            {it.state === "pending" && !it.authRequired && it.error && <p className="text-sm text-muted-foreground">{it.error}</p>}
            {it.state === "pending" && it.authRequired && (
              <>
                <StatusChip size="sm" tone="late" icon={KeyRound} label="Đăng nhập lại để gửi" />
                <p className="text-sm text-muted-foreground">Phiên đăng nhập đã hết. Dữ liệu vẫn được giữ trên máy.</p>
                <Link href="/m/dang-nhap" className="inline-flex min-h-11 items-center text-sm font-medium underline">Đăng nhập lại</Link>
              </>
            )}
            {it.state === "sent" && <span className="flex flex-wrap gap-2"><StatusChip size="sm" tone="on-time" icon={CircleCheck} label="Đã gửi" />{it.status && <StatusChip size="sm" status={it.status} />}</span>}
            {it.state === "rejected" && <><StatusChip size="sm" tone="missed" icon={CircleX} label="Bị từ chối" /><p className="text-sm text-destructive">{it.error}</p></>}
          </li>
        ))}
      </ul>
    </div>
  );
}
