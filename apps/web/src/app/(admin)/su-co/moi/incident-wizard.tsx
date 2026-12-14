"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { applyServerErrors, blockOnDateErrors, DateErrorContext, RenderFields, useDateErrorGate, type FieldSpec } from "@/components/patterns/schema-form";
import { SEVERITY_META } from "@/components/patterns/business-status";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { FORM_SCHEMAS } from "@/lib/domain/form-schemas";
import { formatDate } from "@/lib/domain/format";
import { INCIDENT_TYPES } from "@/lib/domain/incident";
import { MAX_ATTACHMENTS } from "@/lib/domain/incident-schema";
import { reportIncidentAction } from "../actions";

// Thứ tự theo spec 6.5
const STEPS = ["Thông tin chung", "Diễn biến", "Người liên quan, nhân chứng", "Thiệt hại & xử lý", "Ảnh, tệp", "Xem lại & gửi"];
const FILES_STEP = 4;
const NONE = "Không ghi nhận";
type Option = { value: string; label: string };

export function IncidentWizard({ options, today, nowTime, reporter }: { options: { sites: Option[]; points: Record<string, Option[]> }; today: string; nowTime: string; reporter: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useForm<FieldValues>({
    resolver: zodResolver(FORM_SCHEMAS.incidentReport as never) as unknown as Resolver<FieldValues>,
    defaultValues: {
      siteId: options.sites.length === 1 ? options.sites[0]!.value : "", patrolPointId: "", occurredDate: today, occurredTime: nowTime, incidentType: "", severity: "",
      narrative: "", personsInvolved: "", witnesses: "", damage: "", actionsTaken: "", authoritiesNotified: "", attachments: [],
    },
  });
  const v = useWatch({ control: form.control });
  useUnsavedWarning(form.formState.isDirty && !pending);
  const dates = useDateErrorGate();
  const files = (v.attachments ?? []) as string[];

  const fieldsByStep: FieldSpec[][] = [
    [
      { name: "incidentType", label: "Loại sự cố", type: "select", required: true, options: INCIDENT_TYPES.map((t) => ({ value: t, label: t })) },
      { name: "severity", label: "Mức độ", type: "select", required: true, options: Object.entries(SEVERITY_META).map(([value, m]) => ({ value, label: m.label })), hint: "Cao: có người bị thương, cháy, mất tài sản lớn." },
      { name: "occurredDate", label: "Ngày xảy ra", type: "date", required: true },
      { name: "occurredTime", label: "Giờ xảy ra", type: "text", required: true, hint: "Dạng giờ:phút, ví dụ 21:15." },
      { name: "siteId", label: "Mục tiêu", type: "select", required: true, options: options.sites },
      { name: "patrolPointId", label: "Điểm tuần tra", type: "select", options: options.points[v.siteId as string] ?? [], hint: "Bỏ trống nếu xảy ra ngoài các điểm tuần tra." },
    ],
    [{ name: "narrative", label: "Diễn biến", type: "textarea", required: true, hint: "Ghi theo thứ tự thời gian: ai, làm gì, lúc nào." }],
    [
      { name: "personsInvolved", label: "Người liên quan", type: "textarea" },
      { name: "witnesses", label: "Người chứng kiến", type: "textarea" },
    ],
    [
      { name: "damage", label: "Thiệt hại về người, tài sản", type: "textarea" },
      { name: "actionsTaken", label: "Việc đã làm tại chỗ", type: "textarea" },
      { name: "authoritiesNotified", label: "Cơ quan đã báo", type: "text", span: 6, hint: "Ví dụ: Công an phường, PCCC 114." },
    ],
    [],
    [],
  ];
  const fields = fieldsByStep[step]!;
  const stepOf = (name: string) => name === "attachments" ? FILES_STEP : Math.max(0, fieldsByStep.findIndex((fs) => fs.some((f) => f.name === name)));
  const last = step === STEPS.length - 1;

  const go = (n: number) => { setStep(n); requestAnimationFrame(() => heading.current?.focus()); };
  const next = async () => {
    if (blockOnDateErrors(form, dates.errors, fields.map((f) => f.name))) return;
    if (await form.trigger(fields.map((f) => f.name), { shouldFocus: true })) go(step + 1);
  };
  const submit = form.handleSubmit(() => start(async () => {
    const res = await reportIncidentAction(form.getValues());
    if (!res.ok) {
      const first = Object.keys(res.fieldErrors ?? {})[0];
      if (!first) { toast.error(res.error); return; }
      setStep(stepOf(first));
      // Chờ bước có ô lỗi hiện ra rồi mới gắn lỗi và focus
      requestAnimationFrame(() => applyServerErrors(form, res.fieldErrors!, fieldsByStep.flat().map((f) => f.name)));
      return;
    }
    form.reset(form.getValues());
    toast.success(`Đã ghi nhận sự cố ${res.data.code}`);
    router.push(`/su-co/${res.data.id}`);
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Các bước báo sự cố">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button type="button" disabled={i >= step} onClick={() => go(i)} aria-current={i === step ? "step" : undefined}
                className="flex h-9 items-center gap-2 rounded-md px-2 text-[13px] text-muted-foreground outline-none enabled:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current=step]:font-semibold aria-[current=step]:text-foreground">
                {i < step ? <Check aria-hidden className="size-4 text-status-on-time-mark" /> : <span aria-hidden className="w-4 text-center tabular-nums">{i + 1}</span>}{s}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form noValidate className="max-w-3xl space-y-5" onSubmit={(e) => { e.preventDefault(); void (last ? submit() : next()); }}>
        <h2 ref={heading} tabIndex={-1} className="text-group focus-visible:outline-none">Bước {step + 1}/{STEPS.length}: {STEPS[step]}</h2>
        <DateErrorContext.Provider value={dates.report}><RenderFields fields={fields} form={form} /></DateErrorContext.Provider>
        {step === 0 && <p className="text-sm text-muted-foreground">Người báo: <span className="font-medium text-foreground">{reporter}</span></p>}
        {step === FILES_STEP && (
            <div className="space-y-2">
              <label htmlFor="tep-dinh-kem" className="text-sm font-medium">Tệp đính kèm</label>
              <input id="tep-dinh-kem" type="file" multiple className="block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:text-sm" aria-describedby="tep-goi-y"
                onChange={(e) => {
                  const names = [...files, ...Array.from(e.target.files ?? [], (f) => f.name)];
                  if (names.length > MAX_ATTACHMENTS) toast.error(`Đính kèm tối đa ${MAX_ATTACHMENTS} tệp`);
                  form.setValue("attachments", names.slice(0, MAX_ATTACHMENTS), { shouldDirty: true });
                  e.target.value = "";
                }} />
              <p id="tep-goi-y" className="text-[13px] text-muted-foreground">Bản demo chỉ lưu tên tệp, không tải tệp lên. Tối đa {MAX_ATTACHMENTS} tệp.</p>
              <ul className="space-y-1">
                {files.map((f, i) => (
                  <li key={`${f}-${i}`} className="flex items-center gap-2 text-sm"><Paperclip aria-hidden className="size-4 text-muted-foreground" />{f}
                    <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`Bỏ tệp ${f}`} onClick={() => form.setValue("attachments", files.filter((_, k) => k !== i), { shouldDirty: true })}><X aria-hidden className="size-4" /></Button></li>
                ))}
              </ul>
            </div>
        )}
        {last && (
            <section aria-label="Xem lại" data-testid="xem-lai" className="space-y-2">
              <DefinitionList items={[
                { label: "Loại sự cố", value: v.incidentType as string },
                { label: "Mức độ", value: v.severity ? <StatusChip {...SEVERITY_META[v.severity as keyof typeof SEVERITY_META]} /> : null },
                { label: "Xảy ra lúc", value: v.occurredDate ? `${v.occurredTime} ${formatDate(v.occurredDate as string)}` : null },
                { label: "Mục tiêu", value: options.sites.find((s) => s.value === v.siteId)?.label },
                { label: "Điểm tuần tra", value: options.points[v.siteId as string]?.find((p) => p.value === v.patrolPointId)?.label ?? "Ngoài điểm tuần tra" },
                { label: "Người báo", value: reporter },
                { label: "Diễn biến", value: v.narrative as string },
                { label: "Người liên quan", value: (v.personsInvolved as string) || NONE },
                { label: "Người chứng kiến", value: (v.witnesses as string) || NONE },
                { label: "Thiệt hại", value: (v.damage as string) || NONE },
                { label: "Việc đã làm tại chỗ", value: (v.actionsTaken as string) || NONE },
                { label: "Cơ quan đã báo", value: (v.authoritiesNotified as string) || NONE },
                { label: "Ảnh, tệp", value: files.length ? files.join(", ") : NONE },
              ]} />
            </section>
        )}
        <div className="flex justify-between gap-2 border-t pt-4">
          <Button type="button" variant="outline" disabled={step === 0 || pending} onClick={() => go(step - 1)}>Quay lại</Button>
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{last ? "Gửi báo cáo sự cố" : "Tiếp tục"}</Button>
        </div>
      </form>
    </div>
  );
}
