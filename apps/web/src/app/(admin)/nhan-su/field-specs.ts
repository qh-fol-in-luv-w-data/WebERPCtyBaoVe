import type { FieldSpec } from "@/components/patterns/schema-form";
import { EDUCATION_LABEL } from "@/lib/domain/employee";

export const GENDER_LABEL = { male: "Nam", female: "Nữ" } as const;

export const IDENTITY_FIELDS: FieldSpec[] = [
  { name: "fullName", label: "Họ và tên", type: "text", required: true, autoComplete: "name" },
  { name: "gender", label: "Giới tính", type: "select", required: true, row: "gt", options: [{ value: "male", label: "Nam" }, { value: "female", label: "Nữ" }] },
  { name: "dob", label: "Ngày sinh", type: "date", required: true, row: "gt" },
  { name: "birthPlace", label: "Nơi sinh", type: "text", required: true, row: "ns" },
  { name: "hometown", label: "Quê quán", type: "text", required: true, row: "ns" },
  { name: "ethnicity", label: "Dân tộc", type: "text", required: true, row: "dt" },
  { name: "nationality", label: "Quốc tịch", type: "text", required: true, row: "dt" },
];
export const ID_DOC_FIELDS: FieldSpec[] = [
  { name: "idNumber", label: "Số CCCD", type: "text", required: true, inputMode: "numeric", row: "cccd", hint: "12 chữ số. Bản demo chỉ nhận số giả bắt đầu bằng 999." },
  { name: "idIssueDate", label: "Ngày cấp", type: "date", required: true, row: "cccd" },
  { name: "idIssuePlace", label: "Nơi cấp", type: "text", required: true, row: "cccd", span: 6 },
  { name: "socialInsuranceNo", label: "Mã số BHXH", type: "text", inputMode: "numeric", hint: "10 chữ số, để trống nếu chưa có." },
];
export const CONTACT_FIELDS: FieldSpec[] = [
  { name: "phone", label: "Số điện thoại", type: "tel", required: true, row: "lh", autoComplete: "tel" },
  { name: "email", label: "Email", type: "email", row: "lh", autoComplete: "email" },
  { name: "permanentAddress", label: "Địa chỉ thường trú", type: "text", required: true, span: 6 },
  { name: "currentAddress", label: "Nơi ở hiện tại", type: "text", required: true, span: 6 },
];
export const EMERGENCY_FIELDS: FieldSpec[] = [
  { name: "emergencyName", label: "Họ tên", type: "text", required: true, row: "kc" },
  { name: "emergencyRelation", label: "Quan hệ", type: "text", required: true, row: "kc" },
  { name: "emergencyPhone", label: "Số điện thoại", type: "tel", required: true },
];
export const HEALTH_FIELDS: FieldSpec[] = [
  { name: "heightCm", label: "Chiều cao (cm)", type: "number", row: "sk", span: 2 },
  { name: "weightKg", label: "Cân nặng (kg)", type: "number", row: "sk", span: 2 },
  { name: "bloodType", label: "Nhóm máu", type: "select", row: "sk", options: ["O", "A", "B", "AB"].map((v) => ({ value: v, label: v })), span: 2 },
  { name: "healthCheckDate", label: "Ngày khám sức khỏe gần nhất", type: "date" },
];
export const EDUCATION_FIELDS: FieldSpec[] = [
  { name: "educationLevel", label: "Học vấn phổ thông", type: "select", required: true, hint: "Nhân viên bảo vệ cần tốt nghiệp THCS trở lên.", options: Object.entries(EDUCATION_LABEL).map(([value, label]) => ({ value, label })) },
  { name: "professionalLevel", label: "Trình độ chuyên môn", type: "text" },
];
export const GUARD_CERT_FIELDS: FieldSpec[] = [
  { name: "certDocNo", label: "Số chứng chỉ", type: "text", row: "c1" },
  { name: "certIssuer", label: "Cơ quan cấp", type: "text", row: "c1", span: 6 },
  { name: "certIssueDate", label: "Ngày cấp", type: "date", row: "c2" },
  { name: "certExpiryDate", label: "Ngày hết hạn", type: "date", row: "c2", hint: "Chứng chỉ có giá trị 5 năm kể từ ngày cấp." },
];
export const positionFields = (branches: { value: string; label: string }[]): FieldSpec[] => [
  { name: "branchId", label: "Chi nhánh", type: "select", required: true, options: branches },
  { name: "jobTitle", label: "Chức danh", type: "text", required: true, row: "vl" },
  { name: "hireDate", label: "Ngày vào làm", type: "date", required: true, row: "vl" },
];
export const QUALIFICATION_FIELDS: FieldSpec[] = [
  { name: "qualType", label: "Loại", type: "select", required: true, options: [{ value: "security_guard_cert", label: "Chứng chỉ nghiệp vụ bảo vệ" }, { value: "degree", label: "Bằng cấp" }, { value: "certificate", label: "Chứng chỉ khác" }] },
  { name: "name", label: "Tên bằng cấp/chứng chỉ", type: "text", required: true },
  { name: "docNo", label: "Số hiệu", type: "text", row: "q1" },
  { name: "issuer", label: "Nơi cấp", type: "text", required: true, row: "q1", span: 6 },
  { name: "issueDate", label: "Ngày cấp", type: "date", required: true, row: "q2" },
  { name: "expiryDate", label: "Ngày hết hạn", type: "date", row: "q2", hint: "Để trống nếu không có thời hạn." },
];
export const conductFields = (kind: "reward" | "discipline", sites: { value: string; label: string }[]): FieldSpec[] => [
  { name: "eventDate", label: "Ngày", type: "date", required: true, row: "cd" },
  { name: "decisionNo", label: "Số quyết định", type: "text", row: "cd" },
  { name: "title", label: "Hình thức", type: "text", required: true, hint: kind === "reward" ? "Ví dụ: Giấy khen, Thưởng nóng" : "Ví dụ: Khiển trách, Cảnh cáo" },
  { name: "description", label: kind === "reward" ? "Nội dung khen thưởng" : "Hành vi vi phạm", type: "textarea", required: true },
  { name: "siteId", label: "Mục tiêu", type: "select", options: sites },
];
