"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type FieldValues, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import type { ActionResult } from "@/lib/data/errors";
import { FORM_SCHEMAS, type FormSchemaKey } from "@/lib/domain/form-schemas";
import { Field, FieldRow } from "./field";
import { useFormHost } from "./form-host";
import { useUnsavedWarning } from "./use-unsaved-warning";

export interface FieldSpec {
  name: string; label: string; type: "text" | "date" | "select" | "tel" | "email" | "number" | "textarea";
  required?: boolean; hint?: string; options?: { value: string; label: string }[]; row?: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email";
}

export const selectClass = "h-10 w-full rounded-md border border-input bg-card px-3 text-base md:text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive disabled:opacity-50";

function errorAt(errors: FieldValues, name: string): string | undefined {
  const v = name.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], errors) as { message?: string } | undefined;
  return v?.message;
}

export function FieldInput({ spec, form, id }: { spec: FieldSpec; form: UseFormReturn<FieldValues>; id?: string }) {
  const inputId = id ?? spec.name;
  // Lỗi "Ngày không hợp lệ" của DateInput (khi rời ô) hiện cùng chỗ với lỗi zod: lỗi zod/server ưu tiên
  const [dateError, setDateError] = useState<string | null>(null);
  const error = errorAt(form.formState.errors, spec.name) ?? dateError ?? undefined;
  const describedBy = [spec.hint ? `${inputId}-goi-y` : null, error ? `${inputId}-loi` : null].filter(Boolean).join(" ") || undefined;
  const aria = { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, "aria-required": spec.required || undefined } as const;
  let control: React.ReactNode;
  if (spec.type === "date") {
    control = (
      <Controller control={form.control} name={spec.name} render={({ field }) => (
        <DateInput id={inputId} name={field.name} value={(field.value as string | undefined) ?? ""} onChange={field.onChange} onBlur={field.onBlur}
          inputRef={field.ref} onErrorChange={setDateError} {...aria} />
      )} />
    );
    return <Field label={spec.label} htmlFor={inputId} required={spec.required} hint={spec.hint} error={error}>{control}</Field>;
  }
  const common = { id: inputId, ...aria, ...form.register(spec.name) };
  if (spec.type === "select") {
    control = (
      <select {...common} className={selectClass}>
        <option value="">Chọn…</option>
        {spec.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  } else if (spec.type === "textarea") {
    control = <Textarea {...common} rows={3} />;
  } else {
    control = <Input {...common} type={spec.type === "number" ? "text" : spec.type} inputMode={spec.type === "number" ? "numeric" : spec.inputMode} autoComplete={spec.autoComplete ?? "off"} />;
  }
  return <Field label={spec.label} htmlFor={inputId} required={spec.required} hint={spec.hint} error={error}>{control}</Field>;
}

export function RenderFields({ fields, form, idPrefix = "" }: { fields: FieldSpec[]; form: UseFormReturn<FieldValues>; idPrefix?: string }) {
  const groups: FieldSpec[][] = [];
  for (const f of fields) {
    const last = groups.at(-1);
    if (f.row && last && last[0]!.row === f.row) last.push(f);
    else groups.push([f]);
  }
  return (
    <>
      {groups.map((g) => g.length === 1
        ? <FieldInput key={g[0]!.name} spec={g[0]!} form={form} id={`${idPrefix}${g[0]!.name}`} />
        : <FieldRow key={g.map((x) => x.name).join("|")}>{g.map((f) => <FieldInput key={f.name} spec={f} form={form} id={`${idPrefix}${f.name}`} />)}</FieldRow>)}
    </>
  );
}

/** Gắn lỗi server vào trường; focus trường lỗi đầu tiên theo thứ tự trên form (`order`), trường lạ xếp sau */
export function applyServerErrors(form: Pick<UseFormReturn<FieldValues>, "setError">, fieldErrors: Record<string, string>, order: string[] = []): void {
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i; };
  Object.entries(fieldErrors).sort(([a], [b]) => rank(a) - rank(b))
    .forEach(([k, m], i) => form.setError(k, { message: m }, { shouldFocus: i === 0 }));
}

export function SchemaForm({ schemaKey, fields, defaults, action, submitLabel, successMessage }: {
  schemaKey: FormSchemaKey; fields: FieldSpec[]; defaults: Record<string, unknown>;
  action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; submitLabel: string; successMessage: string;
}) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({ resolver: zodResolver(FORM_SCHEMAS[schemaKey] as never) as unknown as Resolver<FieldValues>, defaultValues: defaults });
  useUnsavedWarning(form.formState.isDirty && !pending);
  const onSubmit = form.handleSubmit(() =>
    start(async () => {
      const res = await action(form.getValues());
      if (!res.ok) {
        if (res.fieldErrors) applyServerErrors(form, res.fieldErrors, fields.map((f) => f.name));
        else toast.error(res.error);
        return;
      }
      toast.success(successMessage);
      form.reset(form.getValues());
      close();
      router.refresh();
    }),
  );
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-4">
      <RenderFields fields={fields} form={form} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => { form.reset(defaults); close(); }}>Hủy</Button>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  );
}
