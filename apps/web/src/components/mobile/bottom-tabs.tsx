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

export function BottomTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="no-print fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-4">
        {TABS.map((t) => {
          const active = t.href === "/m" ? pathname === "/m" : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? "page" : undefined}
                className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", active ? "font-semibold text-accent-foreground" : "text-muted-foreground")}>
                <t.icon aria-hidden className="size-5" />{t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
