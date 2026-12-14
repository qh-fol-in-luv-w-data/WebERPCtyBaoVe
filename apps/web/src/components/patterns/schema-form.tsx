"use client";
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";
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
import { Field } from "./field";
import { useFormHost } from "./form-host";
import { useUnsavedWarning } from "./use-unsaved-warning";

export interface FieldSpec {
  name: string; label: string; type: "text" | "date" | "select" | "tel" | "email" | "number" | "textarea";
  required?: boolean; hint?: string; emptyLabel?: string; options?: { value: string; label: string }[]; row?: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email"; span?: 2 | 3 | 6;
}

export const SPAN_CLASS: Record<2 | 3 | 6, string> = { 2: "col-span-6 sm:col-span-2", 3: "col-span-6 sm:col-span-3", 6: "col-span-6" };
export function fieldSpan(spec: FieldSpec): 2 | 3 | 6 {
  return spec.span ?? (spec.type === "textarea" ? 6 : 3);
}

export const selectClass = "h-10 w-full rounded-md border border-input bg-card px-3 text-base md:text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive disabled:opacity-50";

/** Ô ngày đang báo lỗi ("Ngày không hợp lệ", ngoài min/max) theo tên trường. Form dùng để chặn gửi (spec 4.2). */
export function useDateErrorGate() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const report = useCallback((name: string, message: string | null) => setErrors((prev) => {
    if (message ? prev[name] === message : !(name in prev)) return prev;
    const next = { ...prev };
    if (message) next[name] = message; else delete next[name];
    return next;
  }), []);
  return { errors, report };
}
/** FieldInput kiểu ngày báo lỗi của DateInput lên form qua context này (SchemaForm cung cấp; form khác dùng useDateErrorGate) */
export const DateErrorContext = createContext<((name: string, message: string | null) => void) | null>(null);

/** Còn ô ngày lỗi: focus ô lỗi đầu tiên theo `order` và trả true để nơi gọi không gửi form */
export function blockOnDateErrors(form: Pick<UseFormReturn<FieldValues>, "setFocus">, errors: Record<string, string>, order: string[]): boolean {
  const names = Object.keys(errors);
  if (names.length === 0) return false;
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i; };
  form.setFocus(names.sort((a, b) => rank(a) - rank(b))[0]!);
  return true;
}

function errorAt(errors: FieldValues, name: string): string | undefined {
  const v = name.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], errors) as { message?: string } | undefined;
  return v?.message;
}

export function FieldInput({ spec, form, id, className }: { spec: FieldSpec; form: UseFormReturn<FieldValues>; id?: string; className?: string }) {
  const inputId = id ?? spec.name;
  // Lỗi của DateInput (khi rời ô) hiện ở cùng chỗ lỗi của Field và được ưu tiên: ô bắt buộc gõ sai vẫn ghi
  // "Ngày không hợp lệ" thay vì lỗi zod "chưa nhập" (giá trị form lúc đó là "")
  const [dateError, setDateError] = useState<string | null>(null);
  const reportDate = useContext(DateErrorContext);
  const error = dateError ?? errorAt(form.formState.errors, spec.name);
  useEffect(() => () => reportDate?.(spec.name, null), [reportDate, spec.name]);
  const describedBy = [spec.hint && !error ? `${inputId}-goi-y` : null, error ? `${inputId}-loi` : null].filter(Boolean).join(" ") || undefined;
  const aria = { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, "aria-required": spec.required || undefined } as const;
  let control: React.ReactNode;
  if (spec.type === "date") {
    control = (
      <Controller control={form.control} name={spec.name} render={({ field }) => (
        <DateInput id={inputId} name={field.name} value={(field.value as string | undefined) ?? ""} onChange={field.onChange} onBlur={field.onBlur}
          inputRef={field.ref} onErrorChange={(m) => { setDateError(m); reportDate?.(spec.name, m); }} {...aria} />
      )} />
    );
    return <Field label={spec.label} htmlFor={inputId} required={spec.required} hint={spec.hint} error={error} className={className}>{control}</Field>;
  }
  const common = { id: inputId, ...aria, ...form.register(spec.name) };
  if (spec.type === "select") {
    control = (
      <select {...common} className={selectClass}>
        <option value="">{spec.emptyLabel ?? "Chọn…"}</option>
        {spec.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  } else if (spec.type === "textarea") {
    control = <Textarea {...common} rows={3} />;
  } else {
    control = <Input {...common} type={spec.type === "number" ? "text" : spec.type} inputMode={spec.type === "number" ? "numeric" : spec.inputMode} autoComplete={spec.autoComplete ?? "off"} />;
  }
  return <Field label={spec.label} htmlFor={inputId} required={spec.required} hint={spec.hint} error={error} className={className}>{control}</Field>;
}

export function RenderFields({ fields, form, idPrefix = "" }: { fields: FieldSpec[]; form: UseFormReturn<FieldValues>; idPrefix?: string }) {
  return (
    <div className="grid grid-cols-6 gap-x-4 gap-y-4">
      {fields.map((f) => <FieldInput key={f.name} spec={f} form={form} id={`${idPrefix}${f.name}`} className={SPAN_CLASS[fieldSpan(f)]} />)}
    </div>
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
  const dates = useDateErrorGate();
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
  // Còn ô ngày sai thì không gửi (nếu gửi, ô ngày không bắt buộc sẽ được lưu thành "")
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    if (blockOnDateErrors(form, dates.errors, fields.map((f) => f.name))) { e.preventDefault(); return; }
    void onSubmit(e);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DateErrorContext.Provider value={dates.report}><RenderFields fields={fields} form={form} /></DateErrorContext.Provider>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => { form.reset(defaults); close(); }}>Hủy</Button>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  );
}
