"use client";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, FileUp, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { MarkdownView } from "@/components/contract/markdown-view";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import type { ExtractedContract } from "@/lib/domain/contract-extract";
import type { SampleImportFile } from "@/lib/mock/contract-real-data";

type Opt = { value: string; label: string };

interface ParsedWord {
  file: File;
  fileName: string;
  markdown: string;
  warnings: string[];
  extracted: ExtractedContract;
}

interface FormState {
  contractType: "service" | "labor";
  contractNo: string;
  title: string;
  docTitle: string;
  customerId: string;
  employeeId: string;
  laborType: "indefinite" | "definite" | "probation";
  signedDate: string;
  effectiveFrom: string;
  effectiveTo: string;
  valueVnd: string;
  autoRenew: "co" | "khong";
  noticeDays: string;
  activate: "co" | "khong";
}

export function ImportContractWizard({
  canService,
  canLabor,
  customers,
  employees,
  samples,
}: {
  canService: boolean;
  canLabor: boolean;
  customers: Opt[];
  employees: Opt[];
  samples: SampleImportFile[];
}) {
  const id = useId();
  const router = useRouter();
  const [parsed, setParsed] = useState<ParsedWord | null>(null);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<FormState>({
    contractType: canService ? "service" : "labor",
    contractNo: "",
    title: "",
    docTitle: "Hợp đồng chính",
    customerId: customers[0]?.value ?? "",
    employeeId: employees[0]?.value ?? "",
    laborType: "definite",
    signedDate: "",
    effectiveFrom: "",
    effectiveTo: "",
    valueVnd: "",
    autoRenew: "khong",
    noticeDays: "30",
    activate: "co",
  });

  const patch = <K extends keyof FormState>(key: K, val: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  async function analyzeWord(file: File | null) {
    if (!file) return;
    setAnalyzing(true);
    setParseError(null);
    setSubmitError(null);
    setFieldErrors({});
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/hop-dong/phan-tich", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({ ok: false, error: "Không đọc được tệp Word. Thử lại." }))) as {
        ok: boolean;
        error?: string;
        data?: {
          fileName: string;
          markdown: string;
          warnings: string[];
          extracted: ExtractedContract;
          matchedCustomerId: string | null;
          matchedEmployeeId: string | null;
        };
      };
      if (!body.ok || !body.data) {
        setParseError(body.error ?? "Không đọc được tệp Word.");
        return;
      }
      const d = body.data;
      const ex = d.extracted;
      const preferredType: "service" | "labor" =
        ex.contractTypeHint === "labor" && canLabor ? "labor"
          : ex.contractTypeHint === "service" && canService ? "service"
            : canService ? "service" : "labor";

      setParsed({ file, fileName: d.fileName, markdown: d.markdown, warnings: d.warnings, extracted: ex });
      setForm((prev) => ({
        ...prev,
        contractType: preferredType,
        contractNo: ex.contractNo ?? "",
        title: ex.title ?? "",
        customerId: d.matchedCustomerId ?? prev.customerId ?? customers[0]?.value ?? "",
        employeeId: d.matchedEmployeeId ?? prev.employeeId ?? employees[0]?.value ?? "",
        laborType: ex.laborTypeHint ?? prev.laborType,
        signedDate: ex.signedDate ?? "",
        effectiveFrom: ex.effectiveFrom ?? "",
        effectiveTo: ex.effectiveTo ?? "",
        valueVnd: ex.valueVnd !== null ? String(ex.valueVnd) : "",
      }));
      toast.success(
        ex.fieldsFound.length > 0
          ? `Đã chuyển Word sang Markdown và trích xuất ${ex.fieldsFound.length} thông tin.`
          : "Đã chuyển Word sang Markdown.",
      );
    } catch {
      setParseError("Mất kết nối khi đọc tệp Word. Thử lại.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function loadSamplePair(sample: SampleImportFile) {
    setLoadingSampleId(sample.id);
    setParseError(null);
    try {
      const [docxRes, scanRes] = await Promise.all([fetch(sample.docxUrl), fetch(sample.scanUrl)]);
      if (!docxRes.ok || !scanRes.ok) {
        setParseError("Không tải được tệp mẫu từ hệ thống. Thử lại.");
        return;
      }
      const [docxBlob, scanBlob] = await Promise.all([docxRes.blob(), scanRes.blob()]);
      const wordFile = new File([docxBlob], sample.docxName, {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const pdfFile = new File([scanBlob], sample.scanName, { type: "application/pdf" });
      setScanFile(pdfFile);
      await analyzeWord(wordFile);
    } catch {
      setParseError("Mất kết nối khi nạp tệp mẫu. Thử lại.");
    } finally {
      setLoadingSampleId(null);
    }
  }

  async function submitImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!parsed) return;
    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});
    try {
      const fd = new FormData();
      fd.set("wordFile", parsed.file);
      if (scanFile) fd.set("scanFile", scanFile);
      for (const [k, v] of Object.entries(form)) fd.set(k, String(v));
      const res = await fetch("/api/hop-dong/nhap", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({ ok: false, error: "Không lưu được hợp đồng. Thử lại." }))) as {
        ok: boolean;
        error?: string;
        fieldErrors?: Record<string, string>;
        data?: { id: string; href: string };
      };
      if (!body.ok || !body.data) {
        if (body.fieldErrors) setFieldErrors(body.fieldErrors);
        setSubmitError(body.error ?? "Không lưu được hợp đồng.");
        return;
      }
      toast.success("Đã nhập hợp đồng và văn bản vào kho.");
      router.push(body.data.href);
      router.refresh();
    } catch {
      setSubmitError("Mất kết nối. Kiểm tra mạng rồi thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionCard
        id="tai-word"
        title="1. Tải tệp Word (.docx) của hợp đồng cũ"
        description="Hệ thống chuyển nội dung Word sang văn bản chuẩn, giữ tiêu đề, bảng, danh sách và tự đọc số hợp đồng, ngày hiệu lực, giá trị để điền sẵn."
      >
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Tệp Word (.docx, tối đa 5 MB)" htmlFor={`${id}-word`} required error={parseError ?? undefined} className="min-w-[260px] flex-1">
            <Input
              id={`${id}-word`}
              type="file"
              disabled={analyzing || submitting}
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0] ?? null;
                void analyzeWord(file);
              }}
            />
          </Field>
          {analyzing && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden className="size-4 animate-spin" />Đang đọc và trích xuất thông tin…
            </p>
          )}
          {parsed && !analyzing && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <FileUp aria-hidden className="size-4" />Đang xem: <span className="font-mono text-foreground">{parsed.fileName}</span>
            </p>
          )}
        </div>

        {samples.length > 0 && (
          <div className="mt-4 rounded-md border bg-muted/30 p-3" data-testid="tep-mau-nhap-nhanh">
            <p className="text-xs font-medium text-muted-foreground">Tệp hợp đồng mẫu thực tế để thử ngay</p>
            <div className="mt-2 grid gap-2.5 md:grid-cols-2">
              {samples.map((s) => (
                <div key={s.id} className="flex flex-col justify-between gap-2 rounded-md border bg-card p-3">
                  <div>
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-xs text-muted-foreground">{s.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={analyzing || submitting || loadingSampleId !== null}
                      onClick={() => void loadSamplePair(s)}
                    >
                      {loadingSampleId === s.id && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
                      Nạp thử Word + scan
                    </Button>
                    <a href={s.docxUrl} download={s.docxName} className="text-xs font-medium text-accent-foreground underline">
                      Tải .docx
                    </a>
                    <a href={s.scanUrl} download={s.scanName} className="text-xs font-medium text-accent-foreground underline">
                      Tải PDF scan
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </SectionCard>

      {parsed && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
          <SectionCard id="thong-tin-nhap" title="2. Kiểm tra thông tin & đính kèm bản scan">
            <form onSubmit={submitImport} className="space-y-4" noValidate>
              {parsed.extracted.fieldsFound.length > 0 && (
                <div className="rounded-md border bg-muted/30 p-3" data-testid="tom-tat-trich-xuat">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Sparkles aria-hidden className="size-3.5" />Tự trích xuất từ tệp Word ({parsed.extracted.fieldsFound.length} mục)
                  </p>
                  <ul className="space-y-0.5 text-xs">
                    {parsed.extracted.fieldsFound.map((f) => (
                      <li key={f.key}><span className="text-muted-foreground">{f.label}:</span> <span className="font-medium">{f.value}</span></li>
                    ))}
                  </ul>
                </div>
              )}

              {parsed.warnings.length > 0 && (
                <ul aria-label="Cảnh báo chuyển đổi" className="space-y-1 rounded-md border border-warning-border bg-warning-bg p-3 text-xs text-warning-fg">
                  {parsed.warnings.map((w) => <li key={w}>{w}</li>)}
                </ul>
              )}

              {canService && canLabor && (
                <Field label="Loại hợp đồng" htmlFor={`${id}-type`} required>
                  <select
                    id={`${id}-type`}
                    className={selectClass}
                    value={form.contractType}
                    onChange={(e) => patch("contractType", e.target.value as "service" | "labor")}
                  >
                    <option value="service">Hợp đồng dịch vụ</option>
                    <option value="labor">Hợp đồng lao động</option>
                  </select>
                </Field>
              )}

              <Field label="Số hợp đồng" htmlFor={`${id}-no`} required error={fieldErrors.contractNo} hint="Ví dụ 06/2026/HĐDV">
                <Input id={`${id}-no`} value={form.contractNo} onChange={(e) => patch("contractNo", e.target.value)} aria-invalid={fieldErrors.contractNo ? true : undefined} />
              </Field>

              {form.contractType === "service" ? (
                <>
                  <Field label="Khách hàng" htmlFor={`${id}-cust`} required error={fieldErrors.customerId}>
                    <select
                      id={`${id}-cust`}
                      className={selectClass}
                      value={form.customerId}
                      onChange={(e) => patch("customerId", e.target.value)}
                      aria-invalid={fieldErrors.customerId ? true : undefined}
                    >
                      <option value="">Chọn khách hàng</option>
                      {customers.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Tên hợp đồng" htmlFor={`${id}-title`} required error={fieldErrors.title}>
                    <Input id={`${id}-title`} value={form.title} onChange={(e) => patch("title", e.target.value)} aria-invalid={fieldErrors.title ? true : undefined} />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Ngày ký" htmlFor={`${id}-signed`} error={fieldErrors.signedDate}>
                      <DateInput id={`${id}-signed`} value={form.signedDate} onChange={(iso) => patch("signedDate", iso ?? "")} aria-invalid={fieldErrors.signedDate ? true : undefined} />
                    </Field>
                    <Field label="Giá trị (đồng)" htmlFor={`${id}-val`} error={fieldErrors.valueVnd}>
                      <Input id={`${id}-val`} inputMode="numeric" value={form.valueVnd} onChange={(e) => patch("valueVnd", e.target.value)} aria-invalid={fieldErrors.valueVnd ? true : undefined} />
                    </Field>
                  </div>
                </>
              ) : (
                <>
                  <Field label="Nhân viên" htmlFor={`${id}-emp`} required error={fieldErrors.employeeId}>
                    <select
                      id={`${id}-emp`}
                      className={selectClass}
                      value={form.employeeId}
                      onChange={(e) => patch("employeeId", e.target.value)}
                      aria-invalid={fieldErrors.employeeId ? true : undefined}
                    >
                      <option value="">Chọn nhân viên</option>
                      {employees.map((emp) => <option key={emp.value} value={emp.value}>{emp.label}</option>)}
                    </select>
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Loại hợp đồng lao động" htmlFor={`${id}-ltype`} required error={fieldErrors.laborType}>
                      <select
                        id={`${id}-ltype`}
                        className={selectClass}
                        value={form.laborType}
                        onChange={(e) => patch("laborType", e.target.value as FormState["laborType"])}
                      >
                        <option value="definite">Xác định thời hạn</option>
                        <option value="indefinite">Không xác định thời hạn</option>
                        <option value="probation">Thử việc</option>
                      </select>
                    </Field>
                    <Field label="Ngày ký" htmlFor={`${id}-lsigned`} required error={fieldErrors.signedDate}>
                      <DateInput id={`${id}-lsigned`} value={form.signedDate} onChange={(iso) => patch("signedDate", iso ?? "")} aria-invalid={fieldErrors.signedDate ? true : undefined} />
                    </Field>
                  </div>
                </>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hiệu lực từ" htmlFor={`${id}-from`} required error={fieldErrors.effectiveFrom}>
                  <DateInput id={`${id}-from`} value={form.effectiveFrom} onChange={(iso) => patch("effectiveFrom", iso ?? "")} aria-invalid={fieldErrors.effectiveFrom ? true : undefined} />
                </Field>
                <Field label="Hết hạn" htmlFor={`${id}-to`} error={fieldErrors.effectiveTo} hint="Bỏ trống nếu không thời hạn.">
                  <DateInput id={`${id}-to`} value={form.effectiveTo} onChange={(iso) => patch("effectiveTo", iso ?? "")} aria-invalid={fieldErrors.effectiveTo ? true : undefined} />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Báo trước (ngày)" htmlFor={`${id}-notice`} required error={fieldErrors.noticeDays}>
                  <Input id={`${id}-notice`} inputMode="numeric" value={form.noticeDays} onChange={(e) => patch("noticeDays", e.target.value)} aria-invalid={fieldErrors.noticeDays ? true : undefined} />
                </Field>
                {form.contractType === "service" && (
                  <Field label="Tự gia hạn" htmlFor={`${id}-renew`}>
                    <select id={`${id}-renew`} className={selectClass} value={form.autoRenew} onChange={(e) => patch("autoRenew", e.target.value as "co" | "khong")}>
                      <option value="khong">Không</option>
                      <option value="co">Có</option>
                    </select>
                  </Field>
                )}
              </div>

              {form.contractType === "service" && (
                <Field label="Trạng thái sau khi lưu" htmlFor={`${id}-act`}>
                  <select id={`${id}-act`} className={selectClass} value={form.activate} onChange={(e) => patch("activate", e.target.value as "co" | "khong")}>
                    <option value="co">Đưa vào hiệu lực ngay (đã ký)</option>
                    <option value="khong">Lưu nháp</option>
                  </select>
                </Field>
              )}

              <Field label="Tên văn bản" htmlFor={`${id}-doctitle`} required>
                <Input id={`${id}-doctitle`} value={form.docTitle} onChange={(e) => patch("docTitle", e.target.value)} />
              </Field>

              <Field
                label="Bản scan đối chiếu (tùy chọn)"
                htmlFor={`${id}-scan`}
                hint="PDF, JPG hoặc PNG (tối đa 10 MB). Lưu cùng hợp đồng để bấm mở xem và đối chiếu song song."
              >
                <Input
                  id={`${id}-scan`}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setScanFile(e.currentTarget.files?.[0] ?? null)}
                />
                {scanFile && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>Đang đính kèm: <span className="font-mono text-foreground">{scanFile.name}</span></span>
                    <button type="button" className="underline hover:text-foreground" onClick={() => setScanFile(null)}>
                      Bỏ tệp scan
                    </button>
                  </p>
                )}
              </Field>

              {submitError && (
                <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {submitError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => { setParsed(null); setScanFile(null); setSubmitError(null); setFieldErrors({}); }} disabled={submitting}>
                  Chọn tệp Word khác
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 aria-hidden className="size-4 animate-spin" />}
                  Lưu hợp đồng
                </Button>
              </div>
            </form>
          </SectionCard>

          <SectionCard id="xem-truoc-md" title="Xem trước văn bản (Markdown)">
            <MarkdownView markdown={parsed.markdown} paper />
          </SectionCard>
        </div>
      )}
    </div>
  );
}
