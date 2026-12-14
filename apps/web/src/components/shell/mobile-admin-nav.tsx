"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { findNav, iconFor, type NavGroupData, type NavItemData } from "./nav-config";

const PRIORITY_HREFS = ["/tong-quan", "/tuan-tra", "/phan-ca", "/nhan-su", "/luong", "/hop-dong"];

function pickQuickItems(groups: NavGroupData[]): NavItemData[] {
  const all = groups.flatMap((g) => g.items);
  const picked: NavItemData[] = [];
  for (const href of PRIORITY_HREFS) {
    const match = all.find((i) => i.href === href);
    if (match && !picked.some((p) => p.href === match.href)) picked.push(match);
    if (picked.length === 3) break;
  }
  if (picked.length < 3) {
    for (const item of all) {
      if (!picked.some((p) => p.href === item.href)) picked.push(item);
      if (picked.length === 3) break;
    }
  }
  return picked;
}

export function MobileAdminNav({ nav }: { nav: NavGroupData[] }) {
  const pathname = usePathname();
  const activeHref = findNav(pathname)?.href;
  const { toggleSidebar } = useSidebar();
  const quick = pickQuickItems(nav);

  return (
    <nav
      aria-label="Điều hướng nhanh di động"
      className="no-print fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {quick.map((item) => {
          const Icon = iconFor(item.href);
          const active = item.href === activeHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                  active ? "font-semibold text-accent-foreground" : "text-muted-foreground",
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="max-w-full truncate">{item.title}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={toggleSidebar}
            className="flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
          >
            <Menu aria-hidden className="size-5 shrink-0" />
            <span>Danh mục</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
