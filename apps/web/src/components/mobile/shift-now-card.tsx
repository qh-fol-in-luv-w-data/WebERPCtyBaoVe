"use client";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogIn, LogOut, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import { formatTime } from "@/lib/domain/format";

export interface ShiftNow {
  siteName: string | null; shiftLabel: string | null; plannedStart: string | null; plannedEnd: string | null;
  checkInAt: string | null; canCheckIn: boolean; canCheckOut: boolean; reason: string | null;
}
type Act = () => Promise<ActionResult<{ at: string }>>;

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb); window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};
export const OFFLINE_MESSAGE = "Cần có mạng để vào ca. Báo chỉ huy chấm hộ nếu mạng không ổn định.";

/** Thẻ "Ca hiện tại" trên Hôm nay: nút Vào ca / Ra ca 56px; ra sớm phải xác nhận; mất mạng thì tắt nút (luật C6) */
export function ShiftNowCard({ shift, serverNow, onCheckIn, onCheckOut }: { shift: ShiftNow; serverNow: number; onCheckIn: Act; onCheckOut: Act }) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [pending, start] = useTransition();
  const [early, setEarly] = useState<number | null>(null);
  // Giờ hiện tại theo máy chủ: lệch giữa máy chủ và máy bảo vệ đo lúc tải trang
  const offset = useRef<number | null>(null);
  const nowMs = () => { offset.current ??= serverNow - Date.now(); return Date.now() + offset.current; };
  const run = (act: Act, ok: string) => start(async () => {
    const res = await act();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(`${ok} lúc ${formatTime(res.data.at)}`); router.refresh();
  });
  const tryCheckOut = () => {
    const left = shift.plannedEnd ? Math.floor((Date.parse(shift.plannedEnd) - nowMs()) / 60_000) : 0;
    if (left > 0) setEarly(left); else run(onCheckOut, "Đã ra ca");
  };
  const big = "h-14 w-full text-base font-semibold";
  return (
    <section aria-labelledby="ca-hien-tai" className="surface-frame space-y-3 p-4" data-testid="ca-hien-tai">
      <div>
        <h2 id="ca-hien-tai" className="text-base font-semibold">Ca hiện tại</h2>
        {shift.shiftLabel ? (
          <p className="text-sm text-muted-foreground">{shift.siteName} · {shift.shiftLabel}{shift.plannedStart && shift.plannedEnd ? ` (${formatTime(shift.plannedStart)} – ${formatTime(shift.plannedEnd)})` : ""}</p>
        ) : <p className="text-sm text-muted-foreground">Không có ca sắp tới.</p>}
        {shift.checkInAt && <p className="font-medium">Đã vào ca lúc {formatTime(shift.checkInAt)}</p>}
      </div>
      {!online && (shift.canCheckIn || shift.canCheckOut) && (
        <p role="status" className="flex items-start gap-2 text-sm text-warning-fg"><WifiOff aria-hidden className="mt-0.5 size-4 shrink-0" />{OFFLINE_MESSAGE}</p>
      )}
      {shift.canCheckIn && <Button className={big} disabled={pending || !online} onClick={() => run(onCheckIn, "Đã vào ca")}><LogIn aria-hidden className="size-5" />Vào ca</Button>}
      {shift.canCheckOut && <Button className={big} variant="outline" disabled={pending || !online} onClick={tryCheckOut}><LogOut aria-hidden className="size-5" />Ra ca</Button>}
      {!shift.canCheckIn && !shift.canCheckOut && shift.reason && <p className="text-sm">{shift.reason}</p>}
      <AlertDialog open={early !== null} onOpenChange={(o) => { if (!o) setEarly(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ra ca sớm?</AlertDialogTitle>
            <AlertDialogDescription>Bạn ra ca sớm {early} phút. Vẫn ra ca?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-12">Ở lại</AlertDialogCancel>
            <AlertDialogAction className="h-12" onClick={() => run(onCheckOut, "Đã ra ca")}>Vẫn ra ca</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
