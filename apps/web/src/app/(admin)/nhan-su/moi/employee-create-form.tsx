"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ErrorSummary } from "@/components/patterns/error-summary";
import { FormSection } from "@/components/patterns/field";
import { FieldInput, RenderFields, type FieldSpec } from "@/components/patterns/schema-form";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { FIELD_LABEL } from "@/lib/domain/employee-schema";
import { FORM_SCHEMAS } from "@/lib/domain/form-schemas";
import { CONTACT_FIELDS, EDUCATION_FIELDS, EMERGENCY_FIELDS, GUARD_CERT_FIELDS, IDENTITY_FIELDS, ID_DOC_FIELDS, positionFields } from "../field-specs";
import { createEmployeeAction } from "../actions";

const SECTIONS = [
  { id: "nhan-dang", title: "Nhận dạng" }, { id: "giay-to", title: "Giấy tờ tùy thân" }, { id: "lien-he", title: "Liên hệ và địa chỉ" },
  { id: "khan-cap", title: "Liên hệ khẩn cấp" }, { id: "gia-dinh", title: "Quan hệ gia đình" }, { id: "trinh-do", title: "Trình độ" },
  { id: "chung-chi-nvbv", title: "Chứng chỉ nghiệp vụ bảo vệ" }, { id: "vao-lam", title: "Vào làm" },
] as const;

const FAMILY_FIELDS: FieldSpec[] = [
  { name: "relation", label: "Quan hệ", type: "text", required: true },
  { name: "fullName", label: "Họ tên", type: "text", required: true },
  { name: "birthYear", label: "Năm sinh", type: "number" },
  { name: "occupation", label: "Nghề nghiệp", type: "text" },
  { name: "address", label: "Nơi ở", type: "text" },
];

const EMPTY = {
  fullName: "", gender: "", dob: "", birthPlace: "", hometown: "", ethnicity: "", nationality: "Việt Nam",
  idNumber: "", idIssueDate: "", idIssuePlace: "", socialInsuranceNo: "", phone: "", email: "", permanentAddress: "", currentAddress: "",
  emergencyName: "", emergencyRelation: "", emergencyPhone: "", family: [] as Record<string, string>[],
  educationLevel: "", professionalLevel: "", certDocNo: "", certIssuer: "", certIssueDate: "", certExpiryDate: "", branchId: "", jobTitle: "Nhân viên bảo vệ", hireDate: "",
};

export function EmployeeCreateForm({ branches }: { branches: { value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [summary, setSummary] = useState<Record<string, string>>({});
  const form = useForm<FieldValues>({ resolver: zodResolver(FORM_SCHEMAS.create as never) as unknown as Resolver<FieldValues>, defaultValues: { ...EMPTY, branchId: branches.length === 1 ? branches[0]!.value : "" } });
  const family = useFieldArray({ control: form.control, name: "family" });
  const dirty = form.formState.isDirty;
  useUnsavedWarning(dirty && !pending);

  const collect = (errors: FieldValues, prefix = ""): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(errors)) {
      const key = prefix ? `${prefix}-${k}` : k;
      if (v && typeof v === "object" && "message" in v && typeof v.message === "string") out[key] = v.message;
      else if (v && typeof v === "object") Object.assign(out, collect(v as FieldValues, key));
    }
    return out;
  };

  const onSubmit = form.handleSubmit(
    () => start(async () => {
      setSummary({});
      const res = await createEmployeeAction(form.getValues());
      if (!res.ok) {
        if (res.fieldErrors) {
          for (const [k, m] of Object.entries(res.fieldErrors)) form.setError(k, { message: m });
          setSummary(Object.fromEntries(Object.entries(res.fieldErrors).map(([k, m]) => [k.replaceAll(".", "-"), m])));
        } else toast.error(res.error);
        return;
      }
      toast.success(`Đã tạo hồ sơ ${res.data.code}`);
      form.reset(form.getValues());
      router.push(`/nhan-su/${res.data.id}`);
    }),
    (errors) => setSummary(collect(errors)),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Mục lục form" className="hidden lg:block">
        <ol className="sticky top-20 space-y-1 text-sm">
          {SECTIONS.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className="block rounded px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">{i + 1}. {s.title}</a></li>)}
        </ol>
      </nav>
      <div className="min-w-0 space-y-6">
        <ErrorSummary errors={summary} labels={{ ...FIELD_LABEL, certDocNo: "Số chứng chỉ", certIssuer: "Cơ quan cấp", certIssueDate: "Ngày cấp chứng chỉ", certExpiryDate: "Ngày hết hạn chứng chỉ" }} />
        <FormSection id="nhan-dang" title="Nhận dạng"><RenderFields fields={IDENTITY_FIELDS} form={form} /></FormSection>
        <FormSection id="giay-to" title="Giấy tờ tùy thân"><RenderFields fields={ID_DOC_FIELDS} form={form} /></FormSection>
        <FormSection id="lien-he" title="Liên hệ và địa chỉ"><RenderFields fields={CONTACT_FIELDS} form={form} /></FormSection>
        <FormSection id="khan-cap" title="Liên hệ khẩn cấp" description="Người được báo khi có sự cố trong ca trực."><RenderFields fields={EMERGENCY_FIELDS} form={form} /></FormSection>
        <FormSection id="gia-dinh" title="Quan hệ gia đình" description="Bố, mẹ, vợ/chồng, con – theo sơ yếu lý lịch.">
          {family.fields.map((f, i) => (
            <div key={f.id} className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Người thứ {i + 1}</p>
                <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => family.remove(i)}><Trash2 aria-hidden className="size-3.5" />Bỏ người này</Button></div>
              {FAMILY_FIELDS.map((spec) => <FieldInput key={spec.name} spec={{ ...spec, name: `family.${i}.${spec.name}` }} form={form} id={`family-${i}-${spec.name}`} />)}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => family.append({ relation: "", fullName: "", birthYear: "", occupation: "", address: "" })}><Plus aria-hidden className="size-4" />Thêm người</Button>
        </FormSection>
        <FormSection id="trinh-do" title="Trình độ"><RenderFields fields={EDUCATION_FIELDS} form={form} /></FormSection>
        <FormSection id="chung-chi-nvbv" title="Chứng chỉ nghiệp vụ bảo vệ" description="Để trống cả mục nếu chưa có chứng chỉ."><RenderFields fields={GUARD_CERT_FIELDS} form={form} /></FormSection>
        <FormSection id="vao-lam" title="Vào làm"><RenderFields fields={positionFields(branches)} form={form} /></FormSection>
        <StickySaveBar visible={dirty} saving={pending} submitLabel="Tạo hồ sơ" onCancel={() => { form.reset(); setSummary({}); router.push("/nhan-su"); }} />
      </div>
    </form>
  );
}
