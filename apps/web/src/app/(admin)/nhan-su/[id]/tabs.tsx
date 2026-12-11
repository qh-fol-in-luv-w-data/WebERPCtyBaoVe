import Link from "next/link";
import { CircleCheck, CircleX, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditableSection } from "@/components/patterns/editable-section";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { DOC_LABEL, type EmployeeDetail } from "@/lib/data/employees";
import { EDUCATION_LABEL } from "@/lib/domain/employee";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { CERT_STATUS_META } from "../status-meta";
import { addConductAction, addQualificationAction, saveSectionAction, updateQualificationAction } from "../actions";
import {
  CONTACT_FIELDS, EDUCATION_FIELDS, EMERGENCY_FIELDS, GENDER_LABEL, HEALTH_FIELDS, IDENTITY_FIELDS, ID_DOC_FIELDS, QUALIFICATION_FIELDS, conductFields, positionFields,
} from "../field-specs";
import { DeleteDocumentButton } from "./qualification-dialog";

const current = <StatusChip size="sm" tone="on-time" icon={CircleCheck} label="Hiện hành" />;
const s = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));

export function WorkTab({ d, branches }: { d: EmployeeDetail; branches: { value: string; label: string }[] }) {
  const e = d.employee;
  return (
    <>
      <EditableSection id="vi-tri" title="Vị trí hiện tại" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Chi nhánh", value: d.branch.name }, { label: "Chức danh", value: e.jobTitle },
          { label: "Mục tiêu đang trực", value: d.site ? <Link className="underline" href={`/muc-tieu/${d.site.id}`}>{d.site.name}</Link> : null },
          { label: "Dự án", value: d.project?.name }, { label: "Chỉ huy trực tiếp", value: d.commanderName },
          { label: "Ngày vào làm", value: formatDate(e.hireDate) }, { label: "Thâm niên", value: d.tenure },
        ]} />}
        form={<SchemaForm schemaKey="position" fields={positionFields(branches)} defaults={{ branchId: e.branchId, jobTitle: e.jobTitle, hireDate: e.hireDate }}
          action={saveSectionAction.bind(null, e.id, "position")} submitLabel="Lưu vị trí hiện tại" successMessage="Đã lưu vị trí hiện tại" />} />
      <SectionCard id="qua-trinh" title="Quá trình công tác" description="Lấy từ lịch sử điều động. Điều động tại Dự án & mục tiêu.">
        <SimpleTable caption="Quá trình công tác" columns={["Từ", "Đến", "Mục tiêu", "Dự án / KH", "Vai trò", ""]} empty="Chưa có lịch sử điều động."
          rows={d.history.map((h) => ({ key: h.id, cells: [
            formatDate(h.from), h.to ? formatDate(h.to) : "Nay", <Link key="l" className="underline" href={`/muc-tieu/${h.siteId}`}>{h.siteName}</Link>,
            <span key="p">{h.projectName}<span className="block text-xs text-muted-foreground">{h.customerName}</span></span>, h.role, h.current ? current : null,
          ] }))} />
      </SectionCard>
      <SectionCard id="lich-ca" title="Lịch ca & chấm công gần đây" description="Đề xuất – có khi triển khai module Ca & công (đợt 3).">
        <p className="text-sm text-muted-foreground">Chưa có dữ liệu ca trực.</p>
      </SectionCard>
    </>
  );
}

export function PersonalTab({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  const save = (section: Parameters<typeof saveSectionAction>[1]) => saveSectionAction.bind(null, e.id, section);
  return (
    <>
      <EditableSection id="nhan-dang" title="Nhận dạng" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Họ và tên", value: e.fullName }, { label: "Giới tính", value: GENDER_LABEL[e.gender] }, { label: "Ngày sinh", value: formatDate(e.dob) },
          { label: "Nơi sinh", value: e.birthPlace }, { label: "Quê quán", value: e.hometown }, { label: "Dân tộc", value: e.ethnicity }, { label: "Quốc tịch", value: e.nationality },
        ]} />}
        form={<SchemaForm schemaKey="identity" fields={IDENTITY_FIELDS} defaults={{ fullName: e.fullName, gender: e.gender, dob: e.dob, birthPlace: e.birthPlace, hometown: e.hometown, ethnicity: e.ethnicity, nationality: e.nationality }}
          action={save("identity")} submitLabel="Lưu nhận dạng" successMessage="Đã lưu nhận dạng" />} />
      <EditableSection id="giay-to" title="Giấy tờ tùy thân" canEdit={d.can.write && d.can.sensitive}
        view={<DefinitionList items={[
          { label: "Số CCCD", value: d.idNumberDisplay, mono: true }, { label: "Ngày cấp", value: formatDate(e.idIssueDate) }, { label: "Nơi cấp", value: e.idIssuePlace },
          { label: "Mã số BHXH", value: e.socialInsuranceNo, mono: true },
        ]} />}
        form={<SchemaForm schemaKey="idDocs" fields={ID_DOC_FIELDS} defaults={{ idNumber: e.idNumber, idIssueDate: e.idIssueDate, idIssuePlace: e.idIssuePlace, socialInsuranceNo: s(e.socialInsuranceNo) }}
          action={save("idDocs")} submitLabel="Lưu giấy tờ tùy thân" successMessage="Đã lưu giấy tờ tùy thân" />} />
      <EditableSection id="lien-he" title="Liên hệ và địa chỉ" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Số điện thoại", value: e.phone, mono: true }, { label: "Email", value: e.email },
          { label: "Địa chỉ thường trú", value: e.permanentAddress }, { label: "Nơi ở hiện tại", value: e.currentAddress },
        ]} />}
        form={<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={{ phone: e.phone, email: s(e.email), permanentAddress: e.permanentAddress, currentAddress: e.currentAddress }}
          action={save("contact")} submitLabel="Lưu liên hệ và địa chỉ" successMessage="Đã lưu liên hệ và địa chỉ" />} />
      <EditableSection id="khan-cap" title="Liên hệ khẩn cấp" canEdit={d.can.write}
        view={<DefinitionList items={[{ label: "Họ tên", value: d.emergency?.fullName }, { label: "Quan hệ", value: d.emergency?.relation }, { label: "Số điện thoại", value: d.emergency?.phone, mono: true }]} />}
        form={<SchemaForm schemaKey="emergency" fields={EMERGENCY_FIELDS} defaults={{ emergencyName: s(d.emergency?.fullName), emergencyRelation: s(d.emergency?.relation), emergencyPhone: s(d.emergency?.phone) }}
          action={save("emergency")} submitLabel="Lưu liên hệ khẩn cấp" successMessage="Đã lưu liên hệ khẩn cấp" />} />
      <SectionCard id="gia-dinh" title="Quan hệ gia đình">
        <SimpleTable caption="Quan hệ gia đình" columns={["Quan hệ", "Họ tên", "Năm sinh", "Nghề nghiệp", "Nơi ở"]} empty="Chưa khai quan hệ gia đình."
          rows={d.family.map((f) => ({ key: f.id, cells: [f.relation, f.fullName, f.birthYear ?? "", f.occupation ?? "", f.address ?? ""] }))} />
      </SectionCard>
      <EditableSection id="suc-khoe" title="Sức khỏe" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Chiều cao", value: e.heightCm ? `${e.heightCm} cm` : null }, { label: "Cân nặng", value: e.weightKg ? `${e.weightKg} kg` : null },
          { label: "Nhóm máu", value: e.bloodType }, { label: "Ngày khám sức khỏe gần nhất", value: e.healthCheckDate ? formatDate(e.healthCheckDate) : null },
        ]} />}
        form={<SchemaForm schemaKey="health" fields={HEALTH_FIELDS} defaults={{ heightCm: s(e.heightCm), weightKg: s(e.weightKg), bloodType: s(e.bloodType), healthCheckDate: s(e.healthCheckDate) }}
          action={save("health")} submitLabel="Lưu sức khỏe" successMessage="Đã lưu sức khỏe" />} />
    </>
  );
}

function qualDefaults(q: EmployeeDetail["otherQualifications"][number]) {
  return { qualType: q.qualType, name: q.name, docNo: s(q.docNo), issuer: q.issuer, issueDate: q.issueDate, expiryDate: s(q.expiryDate) };
}

export function TrainingTab({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  const c = d.guardCert;
  const meta = CERT_STATUS_META[d.certStatus];
  const addQual = (label: string, qualType: string) => (
    <FormDialog title={label} trigger={<Button variant="ghost" size="sm" className="h-7"><Plus aria-hidden className="size-3.5" />{label}</Button>}>
      <SchemaForm schemaKey="qualification" fields={QUALIFICATION_FIELDS} defaults={{ qualType, name: qualType === "security_guard_cert" ? "Chứng chỉ nghiệp vụ bảo vệ" : "", docNo: "", issuer: "", issueDate: "", expiryDate: "" }}
        action={addQualificationAction.bind(null, e.id)} submitLabel="Lưu" successMessage="Đã thêm" />
    </FormDialog>
  );
  return (
    <>
      <SectionCard id="chung-chi-nvbv" title="Chứng chỉ nghiệp vụ bảo vệ"
        action={d.can.write ? (c ? (
          <FormDialog title="Sửa chứng chỉ nghiệp vụ bảo vệ" trigger={<Button variant="ghost" size="sm" className="h-7">Sửa</Button>}>
            <SchemaForm schemaKey="qualification" fields={QUALIFICATION_FIELDS} defaults={qualDefaults(c)} action={updateQualificationAction.bind(null, e.id, c.id)} submitLabel="Lưu chứng chỉ" successMessage="Đã lưu chứng chỉ" />
          </FormDialog>
        ) : addQual("Thêm chứng chỉ NVBV", "security_guard_cert")) : undefined}>
        {c ? (
          <DefinitionList items={[
            { label: "Số chứng chỉ", value: c.docNo, mono: true }, { label: "Cơ quan cấp", value: c.issuer }, { label: "Ngày cấp", value: formatDate(c.issueDate) },
            { label: "Ngày hết hạn", value: c.expiryDate ? formatDate(c.expiryDate) : null },
            { label: "Trạng thái", value: <StatusChip size="sm" tone={meta.tone} icon={meta.icon} label={meta.label} /> },
          ]} />
        ) : <p className="text-sm text-muted-foreground">Chưa có chứng chỉ nghiệp vụ bảo vệ.</p>}
      </SectionCard>
      <EditableSection id="trinh-do" title="Trình độ" canEdit={d.can.write}
        view={<DefinitionList items={[{ label: "Học vấn phổ thông", value: EDUCATION_LABEL[e.educationLevel] }, { label: "Trình độ chuyên môn", value: e.professionalLevel }]} />}
        form={<SchemaForm schemaKey="education" fields={EDUCATION_FIELDS} defaults={{ educationLevel: e.educationLevel, professionalLevel: s(e.professionalLevel) }}
          action={saveSectionAction.bind(null, e.id, "education")} submitLabel="Lưu trình độ" successMessage="Đã lưu trình độ" />} />
      <SectionCard id="bang-cap" title="Bằng cấp, chứng chỉ khác" action={d.can.write ? addQual("Thêm bằng cấp", "certificate") : undefined}>
        <SimpleTable caption="Bằng cấp, chứng chỉ khác" columns={["Loại", "Tên", "Nơi cấp", "Ngày cấp", "Hết hạn"]} empty="Chưa có bằng cấp, chứng chỉ khác."
          rows={d.otherQualifications.map((q) => ({ key: q.id, cells: [q.qualType === "degree" ? "Bằng cấp" : q.qualType === "certificate" ? "Chứng chỉ" : "Chứng chỉ NVBV", q.name, q.issuer, formatDate(q.issueDate), q.expiryDate ? formatDate(q.expiryDate) : "Không thời hạn"] }))} />
      </SectionCard>
      <SectionCard id="khoa-dao-tao" title="Khóa đào tạo nội bộ" description="Kết quả lấy từ module Đào tạo, sửa tại đó."
        action={<Link href="/dao-tao" className="text-sm text-accent-foreground underline">Xem ở module Đào tạo</Link>}>
        <SimpleTable caption="Khóa đào tạo nội bộ" columns={["Khóa", "Ngày hoàn thành", "Điểm cao nhất", "Kết quả"]} empty="Chưa tham gia khóa nào."
          rows={d.courses.map((c) => ({ key: c.id, cells: [c.courseName, c.completedAt ? formatDate(c.completedAt) : "Chưa hoàn thành", c.bestScore ?? "", c.completedAt ? (c.passed ? "Đạt" : "Chưa đạt") : ""] }))} />
      </SectionCard>
    </>
  );
}

export function ConductTab({ d, sites }: { d: EmployeeDetail; sites: { value: string; label: string }[] }) {
  const e = d.employee;
  const add = (kind: "reward" | "discipline") => d.can.write ? (
    <FormDialog title={kind === "reward" ? "Thêm khen thưởng" : "Thêm kỷ luật"} trigger={<Button variant="ghost" size="sm" className="h-7"><Plus aria-hidden className="size-3.5" />{kind === "reward" ? "Thêm khen thưởng" : "Thêm kỷ luật"}</Button>}>
      <SchemaForm schemaKey="conduct" fields={conductFields(kind, sites)} defaults={{ kind, eventDate: "", decisionNo: "", title: "", description: "", siteId: "" }}
        action={addConductAction.bind(null, e.id)} submitLabel="Lưu" successMessage={kind === "reward" ? "Đã thêm khen thưởng" : "Đã thêm kỷ luật"} />
    </FormDialog>
  ) : undefined;
  const siteName = (id: string | null) => sites.find((x) => x.value === id)?.label ?? "";
  return (
    <>
      <SectionCard id="khen-thuong" title="Khen thưởng" action={add("reward")}>
        <SimpleTable caption="Khen thưởng" columns={["Ngày", "Hình thức", "Nội dung", "Số quyết định", "Mục tiêu"]} empty="Chưa có khen thưởng."
          rows={d.rewards.map((r) => ({ key: r.id, cells: [formatDate(r.eventDate), r.title, r.description, r.decisionNo ?? "", siteName(r.siteId)] }))} />
      </SectionCard>
      <SectionCard id="ky-luat" title="Kỷ luật" action={add("discipline")}>
        <SimpleTable caption="Kỷ luật" columns={["Ngày", "Hình thức", "Hành vi", "Số quyết định", "Mục tiêu"]} empty="Chưa có kỷ luật."
          rows={d.disciplines.map((r) => ({ key: r.id, cells: [formatDate(r.eventDate), r.title, r.description, r.decisionNo ?? "", siteName(r.siteId)] }))} />
      </SectionCard>
    </>
  );
}

const LABOR_TYPE = { indefinite: "Không xác định thời hạn", definite: "Xác định thời hạn", probation: "Thử việc" } as const;
const CONTRACT_STATUS = { active: "Hiệu lực", expired: "Hết hạn", terminated: "Đã chấm dứt" } as const;

export function ContractTab({ d }: { d: EmployeeDetail }) {
  const contracts = d.contracts ?? [];
  return (
    <>
      <SectionCard id="hdld" title="Hợp đồng lao động">
        <SimpleTable caption="Hợp đồng lao động" columns={["Số HĐ", "Loại", "Ngày ký", "Từ", "Đến", "Trạng thái"]} empty="Chưa có hợp đồng."
          rows={contracts.map((c) => ({ key: c.id, cells: [<span key="n" className="font-mono">{c.contractNo}</span>, LABOR_TYPE[c.laborType], formatDate(c.signedDate), formatDate(c.effectiveFrom), c.effectiveTo ? formatDate(c.effectiveTo) : "—", c.status === "active" ? current : CONTRACT_STATUS[c.status]] }))} />
      </SectionCard>
      <SectionCard id="don-gia" title="Đơn giá theo giờ" description="Đề xuất – có khi triển khai module Lương (đợt 3).">
        <p className="text-sm text-muted-foreground">Chưa cấu hình đơn giá.</p>
      </SectionCard>
      <SectionCard id="bao-hiem" title="Bảo hiểm">
        <DefinitionList items={[
          { label: "Mã số BHXH", value: d.employee.socialInsuranceNo, mono: true },
          { label: "Sửa ở", value: <Link className="underline" href="?tab=ca-nhan#giay-to">Tab Cá nhân → Giấy tờ tùy thân</Link> },
        ]} />
      </SectionCard>
    </>
  );
}

export function ComplianceTab({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  return (
    <>
      <SectionCard id="tuan-thu" title="Kiểm tra điều kiện bảo vệ" description="Tự tính từ hồ sơ theo NĐ 96/2016 (sửa đổi) – pháp chế cần xác nhận văn bản áp dụng.">
        {d.isGuard ? (
          <ul className="divide-y text-sm">
            {d.compliance.map((c) => (
              <li key={c.key} className="flex items-start gap-2 py-2">
                {c.ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 text-status-on-time-mark" /> : <CircleX aria-hidden className="mt-0.5 size-4 text-status-missed-mark" />}
                <span className="flex-1"><span className="font-medium">{c.label}</span><span className="sr-only">{c.ok ? ": đạt" : ": chưa đạt"}</span><span className="block text-muted-foreground">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Không áp dụng cho nhân viên văn phòng.</p>}
      </SectionCard>
      <SectionCard id="giay-to-dinh-kem" title="Giấy tờ đính kèm" description="Tải tệp lên có ở đợt sau; đợt này xem và xóa.">
        <SimpleTable caption="Giấy tờ đính kèm" columns={["Loại", "Số", "Ngày cấp", "Hết hạn", "Tệp", ""]} empty="Chưa có giấy tờ."
          rows={d.documents.map((doc) => ({ key: doc.id, cells: [DOC_LABEL[doc.docType], doc.docNo ?? "", doc.issueDate ? formatDate(doc.issueDate) : "", doc.expiryDate ? formatDate(doc.expiryDate) : "", <span key="f" className="font-mono text-xs">{doc.fileName}</span>,
            d.can.write ? <DeleteDocumentButton key="x" employeeId={e.id} documentId={doc.id} label={DOC_LABEL[doc.docType]} /> : null] }))} />
      </SectionCard>
      <SectionCard id="lich-su-xuat" title="Lịch sử xuất lý lịch">
        <SimpleTable caption="Lịch sử xuất lý lịch" columns={["Thời điểm", "Người xuất", "Khách hàng", "Dự án"]} empty="Chưa xuất lý lịch lần nào."
          rows={d.exports.map((x) => ({ key: x.id, cells: [formatDateTime(x.exportedAt), x.exportedByName, x.customerName, x.projectName ?? ""] }))} />
      </SectionCard>
      <SectionCard id="tai-khoan" title="Tài khoản app">
        <DefinitionList items={[{ label: "Tên đăng nhập", value: d.account?.username, mono: true }, { label: "Vai trò", value: d.account?.roleLabel }]} />
      </SectionCard>
    </>
  );
}
