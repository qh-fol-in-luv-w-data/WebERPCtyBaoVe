import { SENSITIVE_MASK } from "./employee-schema";
import { formatDate } from "./format";
import { diffDays } from "./time";
import type { EducationLevel, Employee, EmployeeDocument, EmployeeStatus, ISODate, LaborContract, Qualification } from "./types";

export const EDUCATION_LABEL: Record<EducationLevel, string> = {
  primary: "Tiểu học", lower_secondary: "THCS", upper_secondary: "THPT", vocational: "Trung cấp", college: "Cao đẳng", university: "Đại học",
};
const EDUCATION_RANK: EducationLevel[] = ["primary", "lower_secondary", "upper_secondary", "vocational", "college", "university"];

export const EMPLOYEE_STATUS_LABEL: Record<EmployeeStatus, string> = { active: "Đang làm", on_leave: "Tạm nghỉ", terminated: "Đã nghỉ việc" };

function ymd(d: ISODate) {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  return { y, m, day };
}

function monthsBetween(from: ISODate, to: ISODate): number {
  const a = ymd(from);
  const b = ymd(to);
  let months = (b.y - a.y) * 12 + (b.m - a.m);
  if (b.day < a.day) months -= 1;
  return Math.max(0, months);
}

export function formatTenure(hireDate: ISODate, until: ISODate): string {
  const total = monthsBetween(hireDate, until);
  if (total === 0) return "Dưới 1 tháng";
  const years = Math.floor(total / 12);
  const months = total % 12;
  return [years ? `${years} năm` : "", months ? `${months} tháng` : ""].filter(Boolean).join(" ");
}

export function ageOn(dob: ISODate, on: ISODate): number {
  return Math.floor(monthsBetween(dob, on) / 12);
}

export type CertStatus = "valid" | "expiring" | "expired" | "none";

export function certStatus(expiry: ISODate | null | undefined, today: ISODate): CertStatus {
  if (!expiry) return "none";
  const left = diffDays(today, expiry);
  if (left < 0) return "expired";
  return left <= 30 ? "expiring" : "valid";
}

export interface ComplianceItem {
  key: "age18" | "education" | "health_check" | "background" | "guard_cert" | "labor_contract";
  label: string;
  ok: boolean;
  detail: string;
}

/** Điều kiện nhân viên bảo vệ theo NĐ 96/2016 (sửa đổi 56/2023, 58/2026) – xem docs/ui-ux/ia-research.md [VN-7] */
export function guardCompliance(input: {
  employee: Employee; qualifications: Qualification[]; documents: EmployeeDocument[]; contracts: LaborContract[]; today: ISODate;
  /** Người xem thiếu employee.read_sensitive: không đưa số HĐLĐ vào kết quả */
  hideContractNo?: boolean;
}): ComplianceItem[] {
  const { employee: e, qualifications, documents, contracts, today, hideContractNo = false } = input;
  const age = ageOn(e.dob, today);
  const eduOk = EDUCATION_RANK.indexOf(e.educationLevel) >= EDUCATION_RANK.indexOf("lower_secondary");
  // Điều kiện tính theo giấy tờ đã nộp (tài liệu đính kèm), không theo ô "ngày khám" ở tab Cá nhân
  const healthDoc = documents.find((d) => d.docType === "health_check");
  const hasBackground = documents.some((d) => d.docType === "judicial_record" || d.docType === "cv_form");
  const guardCert = qualifications
    .filter((q) => q.qualType === "security_guard_cert")
    .sort((a, b) => (b.expiryDate ?? "").localeCompare(a.expiryDate ?? ""))[0];
  const cs = certStatus(guardCert?.expiryDate, today);
  // Hợp đồng ghi "active" nhưng đã quá ngày kết thúc thì không còn hiệu lực
  const activeContract = contracts.find((c) => c.status === "active" && (c.effectiveTo === null || c.effectiveTo >= today));

  const certDetail =
    cs === "none" ? "Chưa có chứng chỉ" :
    cs === "expired" ? `Hết hạn ${formatDate(guardCert!.expiryDate!)}` :
    cs === "expiring" ? `Sắp hết hạn ${formatDate(guardCert!.expiryDate!)}` :
    `Còn hạn đến ${formatDate(guardCert!.expiryDate!)}`;

  return [
    { key: "age18", label: "Đủ 18 tuổi", ok: age >= 18, detail: `${age} tuổi` },
    { key: "education", label: "Tốt nghiệp THCS trở lên", ok: eduOk, detail: EDUCATION_LABEL[e.educationLevel] },
    { key: "health_check", label: "Giấy khám sức khỏe", ok: Boolean(healthDoc), detail: !healthDoc ? "Chưa nộp" : healthDoc.issueDate ? `Khám ngày ${formatDate(healthDoc.issueDate)}` : "Đã nộp" },
    { key: "background", label: "Lý lịch tư pháp / bản khai lý lịch", ok: hasBackground, detail: hasBackground ? "Đã nộp" : "Chưa nộp" },
    { key: "guard_cert", label: "Chứng chỉ nghiệp vụ bảo vệ còn hạn", ok: cs === "valid" || cs === "expiring", detail: certDetail },
    { key: "labor_contract", label: "Đã ký hợp đồng lao động", ok: Boolean(activeContract), detail: activeContract ? (hideContractNo ? SENSITIVE_MASK : activeContract.contractNo) : "Chưa có hợp đồng hiệu lực" },
  ];
}
