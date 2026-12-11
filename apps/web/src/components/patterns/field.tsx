import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export function FormSection({ title, description, children, id }: { title: string; description?: string; children: React.ReactNode; id?: string }) {
  return (
    <fieldset id={id} className="scroll-mt-28 space-y-4 border-t pt-6 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="float-left w-full">
        <h2 id={id ? `${id}-tieu-de` : undefined} tabIndex={-1} className="text-group outline-none">{title}</h2>
      </legend>
      {description && <p className="clear-both -mt-2 text-[13px] text-muted-foreground">{description}</p>}
      <div className="clear-both space-y-4">{children}</div>
    </fieldset>
  );
}

export function Field({ label, htmlFor, required, hint, error, children, className }: { label: string; htmlFor: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {required ? <span className="sr-only">bắt buộc</span> : <span className="font-normal text-muted-foreground"> (không bắt buộc)</span>}
      </label>
      {children}
      {error
        ? <p id={`${htmlFor}-loi`} role="alert" className="flex items-start gap-1 text-[13px] text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />{error}</p>
        : hint && <p id={`${htmlFor}-goi-y`} className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function FieldRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]", className)}>{children}</div>;
}
