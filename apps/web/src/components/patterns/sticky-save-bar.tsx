"use client";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Giữ mỗi số đếm liền với chữ ngay sau ("0 lỗi", "12 trường") để màn hẹp không tách dòng giữa số và chữ */
function keepCountsTogether(text: string): React.ReactNode {
  return text.split(/(\d+\s+\S+)/).map((part, i) => (i % 2 === 1 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}

export function StickySaveBar({ visible, saving, onCancel, submitLabel, status }: { visible: boolean; saving: boolean; onCancel: () => void; submitLabel: string; status?: string }) {
  if (!visible) return null;
  return (
    <div role="region" aria-label="Lưu thay đổi" className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t bg-card px-4 py-3 md:-mx-6 md:px-6">
      <p aria-live="polite" className="text-sm text-muted-foreground">{status ? keepCountsTogether(status) : "Bạn có thay đổi chưa lưu"}</p>
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Hủy</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </div>
  );
}
