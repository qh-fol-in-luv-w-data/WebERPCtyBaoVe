import { cn } from "@/lib/utils";
import { PropertyGrid } from "./property-grid";

export function SectionCard({ title, description, action, children, id, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-tieu-de` : undefined} className={cn("min-w-0 scroll-mt-20 space-y-3 border-t pt-5 first:border-t-0 first:pt-0", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          {/* tabIndex -1: chuyển focus về tiêu đề nhóm được sau khi phần tử đang focus bị gỡ (xóa, thu hồi) */}
          <h2 id={id ? `${id}-tieu-de` : undefined} tabIndex={id ? -1 : undefined} className="text-group focus-visible:outline-none">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function DefinitionList({ items }: { items: { label: string; value: React.ReactNode; mono?: boolean }[] }) {
  return <PropertyGrid items={items} />;
}

/** Đưa focus về tiêu đề của SectionCard có `id` (dùng sau thao tác làm mất phần tử đang focus) */
export function focusSectionHeading(id: string): void {
  document.getElementById(`${id}-tieu-de`)?.focus();
}
