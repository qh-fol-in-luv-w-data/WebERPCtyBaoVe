"use client";
import { useLayoutEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function SlotSheet({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  // Sheet mở sẵn, không có trigger: ghi nhớ phần tử đang focus (ô vừa bấm) trước khi Radix chuyển focus vào sheet.
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }, []);
  const close = () => { const next = new URLSearchParams(sp.toString()); next.delete("o"); router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }); };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) close(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={(e) => { const el = opener.current; if (el?.isConnected) { e.preventDefault(); el.focus(); } }}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">Chi tiết lượt tuần tra: ảnh, checklist, thời gian, người chụp và kiểm tra chống gian lận.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
