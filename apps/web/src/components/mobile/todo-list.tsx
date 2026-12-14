import Link from "next/link";
import { ChevronRight, ClipboardList, GraduationCap } from "lucide-react";
import type { Todo } from "@/lib/data/todos";
import { cn } from "@/lib/utils";

const DETAIL: Record<Todo["tone"], string> = { overdue: "font-medium text-destructive", due: "text-warning-fg", normal: "text-muted-foreground" };

export function TodoList({ todos }: { todos: Todo[] }) {
  if (todos.length === 0) return <p className="surface-frame p-4 text-muted-foreground">Không có việc nào đang chờ.</p>;
  return (
    <ul className="space-y-2">
      {todos.map((t) => {
        const Icon = t.kind === "lesson" ? GraduationCap : ClipboardList;
        return (
          <li key={t.id} data-testid="viec-can-lam-item">
            <Link href={t.href} className="surface-frame flex min-h-12 items-center gap-3 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1"><span className="block font-medium">{t.title}</span><span className={cn("block text-sm", DETAIL[t.tone])}>{t.detail}</span></span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
