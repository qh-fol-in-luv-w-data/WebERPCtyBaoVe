"use client";
import { useLayoutEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { DiffRow } from "@/lib/data/audit-log";

/** Trước/sau theo từng trường của một dòng audit; trường đổi được đánh dấu. Mở bằng ?o=<id> */
export function AuditDiffSheet({ title, meta, rows }: { title: string; meta: string; rows: DiffRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }, []);
  const close = () => { const next = new URLSearchParams(sp.toString()); next.delete("o"); router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }); };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) close(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(e) => { const el = opener.current; if (el?.isConnected) { e.preventDefault(); el.focus(); } }}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{meta}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">Thao tác này không ghi giá trị trước và sau.</p> : (
            <table className="w-full text-sm" data-testid="so-sanh">
              <caption className="sr-only">Giá trị trước và sau theo trường</caption>
              <thead><tr className="border-b text-left text-muted-foreground"><th scope="col" className="py-2 pr-2 font-medium">Trường</th><th scope="col" className="py-2 pr-2 font-medium">Trước</th><th scope="col" className="py-2 font-medium">Sau</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.field} className={`border-b align-top ${r.changed ? "bg-warning-bg" : ""}`} data-changed={r.changed || undefined}>
                    <th scope="row" className="py-2 pr-2 text-left font-mono text-[13px] font-normal">{r.field}{r.changed && <span className="ml-1 text-warning-fg">(đổi)</span>}</th>
                    <td className={`break-all py-2 pr-2 ${r.changed ? "text-muted-foreground line-through" : ""}`}>{r.before}</td>
                    <td className="break-all py-2">{r.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
