"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, GraduationCap, House, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/m", label: "Hôm nay", icon: House },
  { href: "/m/tuan-tra", label: "Tuần tra", icon: ScanLine },
  { href: "/m/lich-ca", label: "Lịch ca", icon: CalendarDays },
  { href: "/m/hoc-tap", label: "Học tập", icon: GraduationCap },
];

/** Thanh tab (spec 3.2): nền card, viền trên 1px, tab cao ≥ 56px; tab chọn chữ + icon accent-foreground đậm 600, không nền viên thuốc */
export function BottomTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="no-print fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t bg-card pb-[env(safe-area-inset-bottom)] md:max-w-2xl md:border-x lg:max-w-3xl">
      <ul className="grid grid-cols-4">
        {TABS.map((t) => {
          const active = t.href === "/m" ? pathname === "/m" : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? "page" : undefined}
                className={cn("flex min-h-14 flex-col items-center justify-center gap-1 py-1.5 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset", active ? "font-semibold text-accent-foreground" : "text-muted-foreground")}>
                <t.icon aria-hidden className="size-6" />{t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
