import { cn } from "@/lib/utils";

export function SectionCard({ title, description, action, children, id, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-tieu-de` : undefined} className={cn("rounded-xl border bg-card", className)}>
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          {/* tabIndex -1: chuyển focus về tiêu đề nhóm được sau khi phần tử đang focus bị gỡ (xóa, thu hồi) */}
          <h2 id={id ? `${id}-tieu-de` : undefined} tabIndex={id ? -1 : undefined} className="text-sm font-semibold focus-visible:outline-none">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function DefinitionList({ items }: { items: { label: string; value: React.ReactNode; mono?: boolean }[] }) {
  return (
    <dl className="divide-y text-sm">
      {items.map((it) => (
        <div key={it.label} className="grid gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-muted-foreground">{it.label}</dt>
          <dd className={cn("min-w-0 break-words", it.mono && "font-mono")}>{it.value ?? <span className="text-muted-foreground">Chưa có</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Đưa focus về tiêu đề của SectionCard có `id` (dùng sau thao tác làm mất phần tử đang focus) */
export function focusSectionHeading(id: string): void {
  document.getElementById(`${id}-tieu-de`)?.focus();
}
