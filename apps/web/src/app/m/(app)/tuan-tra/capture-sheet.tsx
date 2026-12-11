"use client";
import { useRef, useState } from "react";
import { RadioGroup } from "radix-ui";
import { Camera, CircleCheck, Flashlight, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusChip } from "@/components/patterns/status-chip";
import { useQueueOwner } from "@/components/mobile/queue-owner";
import { useCamera } from "@/components/mobile/use-camera";
import { capturePhoto, type CapturedPhoto } from "@/lib/client/photo";
import { sendSubmission, type SendOutcome } from "@/lib/client/submission-sender";
import type { GuardSlot } from "@/lib/data/guard";
import { formatDateTime, formatTime } from "@/lib/domain/format";
import { toIsoVn } from "@/lib/domain/time";

export function CaptureSheet({ slot, onClose }: { slot: GuardSlot; onClose: () => void }) {
  const ownerId = useQueueOwner();
  const { videoRef, state: camState, torch, toggleTorch, retry } = useCamera(true);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [result, setResult] = useState<"safe" | "unsafe" | null>(null);
  const [unsafeItems, setUnsafeItems] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome>();
  const [askDiscard, setAskDiscard] = useState(false);
  // Một clientId cho mỗi nội dung gửi: gửi lại sau khi mất phản hồi phải trùng id để server trả 200 (idempotent)
  const clientIdRef = useRef<{ key: string; id: string } | null>(null);

  const shoot = () => {
    const video = videoRef.current;
    if (!video || photos.length >= 2) return;
    const photo = capturePhoto(video, `${slot.pointCode} · ${formatDateTime(new Date())}`);
    // Cập nhật theo giá trị mới nhất: bấm nhanh nhiều lần trước khi render lại cũng không vượt 2 ảnh
    setPhotos((p) => (p.length >= 2 ? p : [...p, photo]));
  };

  // Đóng (Esc, bấm nền, nút X): không đóng khi đang gửi; còn ảnh chưa gửi thì hỏi trước
  const requestClose = () => {
    if (sending) return;
    if (!outcome && photos.length > 0) { setAskDiscard(true); return; }
    onClose();
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (photos.length < slot.minPhotos) e.photos = `Cần ít nhất ${slot.minPhotos} ảnh`;
    if (!result) e.result = "Chọn An toàn hoặc Không an toàn";
    if (result === "unsafe" && unsafeItems.length === 0) e.items = "Chọn ít nhất một mục không an toàn";
    if (result === "unsafe" && !note.trim()) e.note = "Mô tả tình huống không an toàn";
    setErrors(e);
    setServerError(undefined);
    if (Object.keys(e).length) return;
    // Khóa theo toàn bộ nội dung gửi: đổi bất cứ trường nào thì là lượt nộp khác -> clientId mới
    const payloadKey = JSON.stringify([slot.slotId, photos.map((p) => `${p.aHash}:${p.takenAt}`), result, result === "unsafe" ? [...unsafeItems].sort() : [], result === "unsafe" ? note.trim() : ""]);
    if (clientIdRef.current?.key !== payloadKey) clientIdRef.current = { key: payloadKey, id: crypto.randomUUID() };
    setSending(true);
    let out: SendOutcome;
    try {
      out = await sendSubmission({
        clientId: clientIdRef.current.id, slotId: slot.slotId, capturedAt: toIsoVn(new Date(photos[0]!.takenAt)),
        photos: photos.map((p) => ({ dataUrl: p.dataUrl, aHash: p.aHash })),
        answers: slot.checklist.map((it) => ({ itemId: it.id, result: result === "unsafe" && unsafeItems.includes(it.id) ? "unsafe" : "safe" })),
        note: result === "unsafe" ? note.trim() : undefined,
      }, { pointLabel: `${slot.pointName} · ${slot.pointCode}`, ownerId });
    } catch {
      out = { kind: "rejected", code: "UNEXPECTED", error: "Không gửi được. Giữ nguyên màn hình và thử lại." };
    } finally {
      setSending(false);
    }
    if (out.kind === "rejected") {
      setServerError(out.code === "SLOT_DONE" ? "Ô này đã được ghi nhận trước đó, nội dung gửi lúc này không được lưu. Đóng hộp thoại để xem trạng thái hiện tại." : out.error); setErrors(out.fieldErrors ?? {}); return; }
    setOutcome(out);
  };

  return (
    <>
    <Dialog open onOpenChange={(o) => { if (!o) requestClose(); }}>
      {/* Nút đóng của DialogContent cao 44px → 48px theo vùng chạm /m (spec 6.1) */}
      <DialogContent className="flex h-dvh w-full max-w-none flex-col gap-4 overflow-y-auto rounded-none border-0 p-4 pb-0 sm:max-w-md [&>[data-slot=dialog-close]]:size-12">
        <DialogHeader className="text-left">
          <DialogTitle>{slot.pointName} · {slot.pointCode}</DialogTitle>
          <DialogDescription>{slot.instruction} Khung giờ {formatTime(slot.opensAt)}–{formatTime(slot.dueAt)}, ân hạn đến {formatTime(slot.graceUntil)}.</DialogDescription>
        </DialogHeader>

        {outcome ? (
          <div className="space-y-4 py-6 text-center">
            {outcome.kind === "sent" ? (
              <><CircleCheck aria-hidden className="mx-auto size-12 text-status-on-time-mark" /><p className="text-lg font-semibold">Đã ghi nhận</p>
                <StatusChip size="lg" status={outcome.status} /></>
            ) : (
              <><CircleCheck aria-hidden className="mx-auto size-12 text-status-pending-sync-mark" /><p className="text-lg font-semibold">Đã lưu trên máy</p>
                <p className="text-muted-foreground">Lượt chụp sẽ tự gửi khi có mạng. Giờ chụp được giữ nguyên.</p></>
            )}
            <Button className="h-14 w-full text-base" onClick={onClose}>Đóng</Button>
          </div>
        ) : (
          <>
            {serverError && <p role="alert" className="surface-danger px-3 py-2">{serverError}</p>}
            <section aria-label="Camera" className="space-y-2">
              <div className="relative w-full overflow-hidden rounded-lg bg-black">
                <video ref={videoRef} autoPlay playsInline muted aria-label="Khung camera" className="aspect-[4/3] w-full object-cover" />
                {camState === "error" && (
                  <div className="absolute inset-0 grid place-items-center bg-black/80 p-4 text-center text-sm text-white">
                    <div className="space-y-3"><p>Không mở được camera. Cho phép quyền camera trong trình duyệt rồi thử lại.</p>
                      <Button variant="secondary" className="h-12" onClick={retry}><RotateCcw aria-hidden className="size-4" />Thử lại</Button></div>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button className="h-14 flex-1 text-base" onClick={shoot} disabled={camState !== "ready" || photos.length >= 2}><Camera aria-hidden className="size-5" />Chụp ảnh</Button>
                {torch.supported && (
                  <Button variant="outline" className="h-14" aria-pressed={torch.on} onClick={() => void toggleTorch()}><Flashlight aria-hidden className="size-5" /><span className="sr-only">Đèn pin</span></Button>
                )}
              </div>
              {errors.photos && <p role="alert" className="text-base text-destructive">{errors.photos}</p>}
              {photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-2">
                  {photos.map((p, i) => (
                    <li key={p.takenAt + i} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL vừa chụp */}
                      <img src={p.dataUrl} alt={`Ảnh đã chụp ${i + 1}`} className="aspect-[4/3] w-full rounded-md border object-cover" />
                      <Button size="icon" variant="secondary" className="absolute top-1 right-1 size-12" aria-label={`Xóa ảnh ${i + 1}`} onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))}><Trash2 aria-hidden className="size-4" /></Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-label="Kết quả kiểm tra" className="space-y-2">
              <RadioGroup.Root aria-label="Kết quả kiểm tra" value={result ?? ""} onValueChange={(v) => setResult(v as "safe" | "unsafe")} className="grid grid-cols-2 gap-2">
                <RadioGroup.Item value="safe" className="flex h-14 items-center justify-center gap-2 rounded-md border border-input bg-card text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-2 data-[state=checked]:border-status-on-time-mark">
                  <CircleCheck aria-hidden className="size-5 text-status-on-time-mark" />An toàn
                </RadioGroup.Item>
                <RadioGroup.Item value="unsafe" className="flex h-14 items-center justify-center gap-2 rounded-md border border-input bg-card text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-2 data-[state=checked]:border-destructive data-[state=checked]:text-destructive">
                  <TriangleAlert aria-hidden className="size-5" />Không an toàn
                </RadioGroup.Item>
              </RadioGroup.Root>
              {errors.result && <p role="alert" className="text-base text-destructive">{errors.result}</p>}
            </section>

            {result === "unsafe" && (
              <section aria-label="Chi tiết không an toàn" className="space-y-3">
                <fieldset className="space-y-2">
                  <legend className="text-base font-medium">Mục không an toàn</legend>
                  {slot.checklist.map((it) => (
                    <Label key={it.id} htmlFor={`muc-${it.id}`} className="flex min-h-12 w-full items-center gap-3 text-base font-normal">
                      <Checkbox id={`muc-${it.id}`} checked={unsafeItems.includes(it.id)} onCheckedChange={(v) => setUnsafeItems((xs) => (v ? [...xs, it.id] : xs.filter((x) => x !== it.id)))} />
                      {it.content}
                    </Label>
                  ))}
                  {errors.items && <p role="alert" className="text-base text-destructive">{errors.items}</p>}
                </fieldset>
                <div className="grid gap-1">
                  <Label htmlFor="mo-ta">Mô tả tình huống<span className="sr-only"> (bắt buộc)</span></Label>
                  <Textarea id="mo-ta" rows={3} aria-required value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={errors.note ? true : undefined} aria-describedby={errors.note ? "mo-ta-loi" : undefined} />
                  {errors.note && <p id="mo-ta-loi" role="alert" className="text-base text-destructive">{errors.note}</p>}
                </div>
              </section>
            )}

            <div className="sticky bottom-0 -mx-4 mt-auto border-t bg-card p-3">
              <Button className="h-14 w-full text-base" onClick={() => void submit()} disabled={sending}>{sending ? "Đang gửi…" : "Gửi"}</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
    <AlertDialog open={askDiscard} onOpenChange={setAskDiscard}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Bỏ lượt chụp chưa gửi?</AlertDialogTitle>
          <AlertDialogDescription>Ảnh và kết quả vừa nhập chưa được gửi hay lưu trên máy. Đóng lúc này sẽ mất lượt chụp.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Ở lại</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={onClose}>Bỏ lượt chụp</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
