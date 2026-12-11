"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleDashed, Clock, CloudUpload, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META, type Tone } from "@/components/patterns/status-config";
import { useQueue } from "@/components/mobile/use-queue";
import type { GuardSlot } from "@/lib/data/guard";
import { formatTime } from "@/lib/domain/format";
import { CaptureSheet } from "./capture-sheet";

type ViewSlot = Omit<GuardSlot, "state"> & { state: GuardSlot["state"] | "queued" };

function chip(s: ViewSlot, now: number): { label: string; tone: Tone; icon: typeof Clock } {
  if (s.state === "queued") return { label: "Chờ gửi", tone: "pending-sync", icon: CloudUpload };
  if (s.state === "done" || s.state === "missed") { const m = SLOT_STATUS_META[s.status]; return { label: m.label, tone: m.tone, icon: m.icon }; }
  if (s.state === "upcoming") return { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed };
  return now > Date.parse(s.dueAt) ? { label: "Quá giờ – còn ân hạn", tone: "late", icon: Clock } : { label: "Đang mở", tone: "pending-sync", icon: ScanLine };
}

type Group<T extends { opensAt: string; dueAt: string; state: string }> = { key: string; label: string; rank: number; slots: T[] };

/** Nhóm theo khung giờ: nhóm có ô đang mở/chờ gửi lên đầu, rồi nhóm sắp tới (tăng dần), rồi nhóm đã qua (mới nhất trước) */
function groupSlots<T extends { opensAt: string; dueAt: string; state: string }>(slots: T[]): Group<T>[] {
  const map = new Map<string, Group<T>>();
  for (const s of slots) {
    const key = `${s.opensAt}|${s.dueAt}`;
    const g = map.get(key) ?? { key, label: `${formatTime(s.opensAt)}–${formatTime(s.dueAt)}`, rank: 2, slots: [] };
    g.slots.push(s);
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) g.rank = g.slots.some((s) => s.state === "open" || s.state === "queued") ? 0 : g.slots.some((s) => s.state === "upcoming") ? 1 : 2;
  return groups.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? b.key.localeCompare(a.key) : a.key.localeCompare(b.key)));
}

export function PatrolList({ slots, now, initialCapture }: { slots: GuardSlot[]; now: number; initialCapture?: string }) {
  const router = useRouter();
  const { items, ready } = useQueue();
  const [capturing, setCapturing] = useState<string | null>(() =>
    initialCapture && slots.some((s) => s.slotId === initialCapture && s.state === "open") ? initialCapture : null);
  const openCapture = (slotId: string | null) => {
    setCapturing(slotId);
    const url = new URL(window.location.href);
    if (slotId) url.searchParams.set("chup", slotId); else url.searchParams.delete("chup");
    window.history.replaceState(null, "", url);          // không gọi server – vẫn chạy khi mất mạng
  };
  // Khi mất mạng, router.refresh() của Next thất bại sẽ chuyển sang điều hướng cứng (trang lỗi trình duyệt) → chỉ refresh khi có mạng
  const refreshIfOnline = () => { if (navigator.onLine) router.refresh(); };

  // Hàng đợi gửi xong thêm một mục → tải lại trạng thái ô từ server (bỏ qua lần đọc đầu)
  const sentCount = items.filter((i) => i.state === "sent").length;
  const lastSent = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (lastSent.current !== null && sentCount > lastSent.current && navigator.onLine) router.refresh();
    lastSent.current = sentCount;
  }, [ready, sentCount, router]);

  const queued = new Set(items.filter((i) => i.state === "pending").map((i) => i.slotId));
  const view: ViewSlot[] = slots.map((s) => (s.state === "open" && queued.has(s.slotId) ? { ...s, state: "queued" } : s));
  const current = slots.find((s) => s.slotId === capturing);   // giữ hộp thoại (kể cả khi hiện "Đã lưu trên máy") đến khi bấm Đóng

  return (
    <>
      {view.length === 0 ? (
        <p className="surface-frame p-4 text-muted-foreground">Mục tiêu chưa có lịch tuần tra trong 12 giờ quanh thời điểm này.</p>
      ) : (
        <div className="space-y-5">
          {groupSlots(view).map((g) => (
            <section key={g.key} className="space-y-2">
              <h2 className="font-mono text-sm font-semibold text-muted-foreground">{g.label}</h2>
              <ul className="surface-frame px-3">
                {g.slots.map((s) => {
                  const c = chip(s, now);
                  return (
                    <li key={s.slotId} data-testid="o-tuan-tra" data-slot-id={s.slotId} data-state={s.state} className="flex min-h-12 items-center justify-between gap-3 border-b px-1 py-3 last:border-b-0">
                      <div className="min-w-0 space-y-1"><p className="truncate font-medium">{s.pointName}</p><StatusChip size="lg" tone={c.tone} icon={c.icon} label={c.label} /></div>
                      {s.state === "open" && <Button className="h-12 min-w-24 text-base" onClick={() => openCapture(s.slotId)}>Chụp</Button>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {current && <CaptureSheet slot={current} onClose={() => { openCapture(null); refreshIfOnline(); }} />}
    </>
  );
}
