"use client";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Lock } from "lucide-react";
import { toast } from "sonner";
import { MarkdownView } from "@/components/contract/markdown-view";
import { Field } from "@/components/patterns/field";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fillTemplate } from "@/lib/domain/contract";
import type { PrefillValue } from "@/lib/data/contract-templates";
import { generateDocumentAction, updateDraftDocumentAction } from "../actions";

export interface ComposeProps {
  docId?: string; templateId: string; templateLabel: string; contractType: "service" | "labor"; contractId: string; contractLabel: string; body: string; fields: PrefillValue[];
}

const MULTILINE = new Set(["danh_sach_muc_tieu"]);

/** H5 bước 2–3: điền chỗ trống (khóa hệ thống chỉ đọc) → xem lại bản điền → lưu nháp. Duyệt ở trang văn bản */
export function ComposeWizard(p: ComposeProps) {
  const id = useId();
  const router = useRouter();
  const [step, setStep] = useState<2 | 3>(2);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(p.fields.map((f) => [f.key, f.value])));
  const [pending, start] = useTransition();
  const filled = fillTemplate(p.body, values);
  const locked = p.fields.filter((f) => f.locked), open = p.fields.filter((f) => !f.locked);

  const save = () => start(async () => {
    const res = p.docId
      ? await updateDraftDocumentAction(p.docId, values)
      : await generateDocumentAction({ templateId: p.templateId, contractType: p.contractType, contractId: p.contractId, values });
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(res.data.missing.length ? `Đã lưu nháp. Còn ${res.data.missing.length} chỗ trống, điền đủ mới duyệt được.` : "Đã lưu nháp. Nhờ người khác duyệt văn bản.");
    router.push(`/hop-dong/van-ban/${res.data.id}`);
  });

  return (
    <div className="space-y-4">
      <ol aria-label="Các bước" className="flex flex-wrap gap-4 text-sm">
        <li className="text-muted-foreground">1. Chọn mẫu và hợp đồng ✓</li>
        <li aria-current={step === 2 ? "step" : undefined} className={step === 2 ? "font-semibold" : "text-muted-foreground"}>2. Điền thông tin</li>
        <li aria-current={step === 3 ? "step" : undefined} className={step === 3 ? "font-semibold" : "text-muted-foreground"}>3. Xem lại và lưu nháp</li>
      </ol>
      <p className="text-sm text-muted-foreground">{p.templateLabel} · {p.contractLabel}</p>
      {step === 2 ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setStep(3); }}>
          {open.length > 0 && (
            <SectionCard title="Cần điền" description="Bỏ trống thì vẫn lưu nháp được, nhưng chưa duyệt được.">
              <div className="grid gap-4 sm:grid-cols-2">
                {open.map((f) => (
                  <Field key={f.key} label={f.label} htmlFor={`${id}-${f.key}`} hint={`Chỗ điền {{${f.key}}}`} className={MULTILINE.has(f.key) ? "sm:col-span-2" : undefined}>
                    {MULTILINE.has(f.key)
                      ? <Textarea id={`${id}-${f.key}`} value={values[f.key] ?? ""} maxLength={2000} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                      : <Input id={`${id}-${f.key}`} value={values[f.key] ?? ""} maxLength={2000} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />}
                  </Field>
                ))}
              </div>
            </SectionCard>
          )}
          {locked.length > 0 && (
            <SectionCard title="Lấy từ hệ thống" description="Chỉ đọc. Sửa ở hồ sơ khách hàng, hợp đồng hoặc nhân viên nếu sai.">
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {locked.map((f) => (
                  <div key={f.key} data-testid={`khoa-${f.key}`}>
                    <dt className="flex items-center gap-1 text-[13px] text-muted-foreground"><Lock aria-hidden className="size-3" />{f.label}</dt>
                    <dd className="whitespace-pre-line">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </SectionCard>
          )}
          <Button type="submit">Xem lại</Button>
        </form>
      ) : (
        <div className="space-y-4">
          {filled.missing.length > 0 && (
            <p role="status" className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              Còn {filled.missing.length} chỗ trống: {filled.missing.map((k) => `{{${k}}}`).join(", ")}. Lưu nháp được nhưng chưa duyệt được.
            </p>
          )}
          <SectionCard title="Bản xem trước"><MarkdownView markdown={filled.text} className="mx-auto max-w-3xl" /></SectionCard>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setStep(2)} disabled={pending}>Quay lại sửa</Button>
            <Button onClick={save} disabled={pending}>{pending ? "Đang lưu…" : "Lưu nháp"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
