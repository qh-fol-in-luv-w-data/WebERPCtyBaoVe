import { cn } from "@/lib/utils";

export interface PropertyItem { label: string; value: React.ReactNode; mono?: boolean; /** số cột chiếm ở lưới 3 cột (địa chỉ, ghi chú dài) */ span?: 1 | 2 | 3 }

/** Nhóm thuộc tính (spec 5.1): nhãn 12px trên giá trị 14px/500, lưới 3 cột (2 cột dưới 1024px, 1 cột dưới 640px), không kẻ dòng. */
export function PropertyGrid({ items, className }: { items: PropertyItem[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map((it) => (
        <div key={it.label} className={cn("min-w-0", it.span === 2 && "sm:col-span-2", it.span === 3 && "sm:col-span-2 lg:col-span-3")}>
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className={cn("mt-0.5 min-w-0 text-sm font-medium break-words", it.mono && "font-mono")}>
            {it.value ?? <span className="font-normal text-muted-foreground">Chưa có</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
