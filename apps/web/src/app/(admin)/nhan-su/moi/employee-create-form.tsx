"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/patterns/field";
import { FormSectionNav, remainingSummary, useSectionStatuses, type FormSectionDef } from "@/components/patterns/form-section-nav";
import { blockOnDateErrors, DateErrorContext, FieldInput, RenderFields, useDateErrorGate, type FieldSpec } from "@/components/patterns/schema-form";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { FORM_SCHEMAS } from "@/lib/domain/form-schemas";
import { CONTACT_FIELDS, EDUCATION_FIELDS, EMERGENCY_FIELDS, GUARD_CERT_FIELDS, IDENTITY_FIELDS, ID_DOC_FIELDS, positionFields } from "../field-specs";
import { createEmployeeAction } from "../actions";

const FAMILY_FIELDS: FieldSpec[] = [
  { name: "relation", label: "Quan hệ", type: "text", required: true },
  { name: "fullName", label: "Họ tên", type: "text", required: true },
  { name: "birthYear", label: "Năm sinh", type: "number", span: 2 },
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
  const form = useForm<FieldValues>({ resolver: zodResolver(FORM_SCHEMAS.create as never) as unknown as Resolver<FieldValues>, shouldFocusError: false, defaultValues: { ...EMPTY, branchId: branches.length === 1 ? branches[0]!.value : "" } });
  const family = useFieldArray({ control: form.control, name: "family" });
  useUnsavedWarning(form.formState.isDirty && !pending);

  const [serverErrorSignal, setServerErrorSignal] = useState(0);
  const dates = useDateErrorGate();
  const familyCount = family.fields.length;
  const position = useMemo(() => positionFields(branches), [branches]);
  // Ghi nhớ: form render lại mỗi phím gõ (useSectionStatuses), danh sách nhóm chỉ đổi khi thêm/bỏ người hoặc đổi chi nhánh
  const sections = useMemo<FormSectionDef[]>(() => {
    const req = (fs: FieldSpec[]) => fs.filter((f) => f.required).map((f) => f.name);
    const names = (fs: FieldSpec[]) => fs.map((f) => f.name);
    const familyRequired = Array.from({ length: familyCount }, (_, i) => [`family.${i}.relation`, `family.${i}.fullName`]).flat();
    return [
      { id: "nhan-dang", title: "Nhận dạng", fields: names(IDENTITY_FIELDS), required: req(IDENTITY_FIELDS) },
      { id: "giay-to", title: "Giấy tờ tùy thân", fields: names(ID_DOC_FIELDS), required: req(ID_DOC_FIELDS) },
      { id: "lien-he", title: "Liên hệ và địa chỉ", fields: names(CONTACT_FIELDS), required: req(CONTACT_FIELDS) },
      { id: "khan-cap", title: "Liên hệ khẩn cấp", fields: names(EMERGENCY_FIELDS), required: req(EMERGENCY_FIELDS) },
      { id: "gia-dinh", title: "Quan hệ gia đình", fields: ["family"], required: familyRequired },
      { id: "trinh-do", title: "Trình độ", fields: names(EDUCATION_FIELDS), required: req(EDUCATION_FIELDS) },
      { id: "chung-chi-nvbv", title: "Chứng chỉ nghiệp vụ bảo vệ", fields: names(GUARD_CERT_FIELDS), required: req(GUARD_CERT_FIELDS) },
      { id: "vao-lam", title: "Vào làm", fields: names(position), required: req(position) },
    ];
  }, [familyCount, position]);
  const statuses = useSectionStatuses(sections, form.control);
  const order = [...IDENTITY_FIELDS, ...ID_DOC_FIELDS, ...CONTACT_FIELDS, ...EMERGENCY_FIELDS, ...EDUCATION_FIELDS, ...GUARD_CERT_FIELDS, ...position].map((f) => f.name);

  const onSubmit = form.handleSubmit(() =>
    start(async () => {
      const res = await createEmployeeAction(form.getValues());
      if (!res.ok) {
        if (res.fieldErrors) {
          for (const [k, m] of Object.entries(res.fieldErrors)) form.setError(k, { message: m });
          setServerErrorSignal((n) => n + 1);
        } else toast.error(res.error);
        return;
      }
      toast.success(`Đã tạo hồ sơ ${res.data.code}`);
      form.reset(form.getValues());
      router.push(`/nhan-su/${res.data.id}`);
    }),
  );
  // Còn ô ngày sai thì không gửi (spec 4.2)
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    if (blockOnDateErrors(form, dates.errors, order)) { e.preventDefault(); return; }
    void onSubmit(e);
  };

  return (
    <DateErrorContext.Provider value={dates.report}>
      <form onSubmit={submit} noValidate className="mx-auto w-full max-w-[720px] space-y-6">
        <FormSectionNav control={form.control} sections={sections} focusSignal={serverErrorSignal} />
        <FormSection id="nhan-dang" title="Nhận dạng"><RenderFields fields={IDENTITY_FIELDS} form={form} /></FormSection>
        <FormSection id="giay-to" title="Giấy tờ tùy thân"><RenderFields fields={ID_DOC_FIELDS} form={form} /></FormSection>
        <FormSection id="lien-he" title="Liên hệ và địa chỉ"><RenderFields fields={CONTACT_FIELDS} form={form} /></FormSection>
        <FormSection id="khan-cap" title="Liên hệ khẩn cấp" description="Người được báo khi có sự cố trong ca trực."><RenderFields fields={EMERGENCY_FIELDS} form={form} /></FormSection>
        <FormSection id="gia-dinh" title="Quan hệ gia đình" description="Bố, mẹ, vợ/chồng, con – theo sơ yếu lý lịch.">
          {family.fields.map((f, i) => (
            // Từ sm: mỗi ô là subgrid 3 hàng (nhãn · ô nhập · lỗi) nên nhãn xuống dòng "(không bắt buộc)" không đẩy ô nhập lệch hàng; nút xóa nằm ở hàng ô nhập
            <div key={f.id} className="grid grid-cols-6 items-start gap-x-3 gap-y-2 border-b py-3 sm:grid-cols-[repeat(5,minmax(0,1fr))_2.5rem] sm:grid-rows-[auto_auto_auto] sm:gap-y-1.5">
              {FAMILY_FIELDS.map((spec) => <FieldInput key={spec.name} spec={{ ...spec, name: `family.${i}.${spec.name}` }} form={form} id={`family-${i}-${spec.name}`} className="col-span-6 sm:col-span-1 sm:row-span-3 sm:grid-rows-subgrid sm:[&>label]:self-end" />)}
              <Button type="button" variant="ghost" size="icon" className="sm:col-start-6 sm:row-start-2 sm:self-center" aria-label={`Bỏ người thứ ${i + 1}`} onClick={() => family.remove(i)}><Trash2 aria-hidden /></Button>
            </div>
          ))}
          <Button type="button" variant="link" className="px-0" onClick={() => family.append({ relation: "", fullName: "", birthYear: "", occupation: "", address: "" })}><Plus aria-hidden className="size-4" />Thêm người</Button>
        </FormSection>
        <FormSection id="trinh-do" title="Trình độ"><RenderFields fields={EDUCATION_FIELDS} form={form} /></FormSection>
        <FormSection id="chung-chi-nvbv" title="Chứng chỉ nghiệp vụ bảo vệ" description="Để trống cả mục nếu chưa có chứng chỉ."><RenderFields fields={GUARD_CERT_FIELDS} form={form} /></FormSection>
        <FormSection id="vao-lam" title="Vào làm"><RenderFields fields={position} form={form} /></FormSection>
        <StickySaveBar visible saving={pending} submitLabel="Tạo hồ sơ" status={remainingSummary(statuses)} onCancel={() => { form.reset(); router.push("/nhan-su"); }} />
      </form>
    </DateErrorContext.Provider>
  );
}
