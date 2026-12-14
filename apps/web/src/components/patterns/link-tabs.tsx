import Link from "next/link";
import { cn } from "@/lib/utils";

/** Tab chuyển trang cùng nhóm (mỗi tab một URL). Tab trong một bản ghi thì dùng RecordLayout. */
export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; label: string; active: boolean; count?: number }[] }) {
  return (
    <nav aria-label={label} className="no-print mb-4 overflow-x-auto border-b">
      <ul className="flex gap-4">
        {tabs.map((t) => (
          <li key={t.href}>
            <Link href={t.href} aria-current={t.active ? "page" : undefined}
              className={cn("-mb-px inline-flex h-10 items-center border-b-2 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                t.active ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t.count === undefined ? t.label : `${t.label} (${t.count})`}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
