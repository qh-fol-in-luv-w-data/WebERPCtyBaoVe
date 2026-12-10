"use client";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorState({ title = "Không tải được dữ liệu", description = "Đã có lỗi khi tải phần này. Thử lại sau ít phút.", onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="grid place-items-center gap-2 rounded-xl border border-destructive/30 bg-card px-6 py-10 text-center">
      <TriangleAlert aria-hidden className="size-6 text-destructive" />
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Thử lại</Button>}
    </div>
  );
}
