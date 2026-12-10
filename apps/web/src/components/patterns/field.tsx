import { cn } from "@/lib/utils";

export function FormSection({ title, description, children, id }: { title: string; description?: string; children: React.ReactNode; id?: string }) {
  return (
    <fieldset id={id} className="scroll-mt-20 space-y-4 rounded-xl border bg-card p-4 md:p-5">
      <legend className="float-left mb-1 w-full text-base font-semibold">{title}</legend>
      {description && <p className="clear-both -mt-2 text-sm text-muted-foreground">{description}</p>}
      <div className="clear-both max-w-2xl space-y-4">{children}</div>
    </fieldset>
  );
}

export function Field({ label, htmlFor, required, hint, error, children }: { label: string; htmlFor: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}{required && (<><span aria-hidden className="text-destructive"> *</span><span className="sr-only">bắt buộc</span></>)}
      </label>
      {hint && <p id={`${htmlFor}-goi-y`} className="text-xs text-muted-foreground">{hint}</p>}
      {children}
      {error && <p id={`${htmlFor}-loi`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function FieldRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]", className)}>{children}</div>;
}
