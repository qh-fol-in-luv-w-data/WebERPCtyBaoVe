"use client";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StickySaveBar({ visible, saving, onCancel, submitLabel }: { visible: boolean; saving: boolean; onCancel: () => void; submitLabel: string }) {
  if (!visible) return null;
  return (
    <div role="region" aria-label="Lưu thay đổi" className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
      <p className="text-sm text-muted-foreground">Bạn có thay đổi chưa lưu</p>
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Hủy</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </div>
  );
}
