import { describe, expect, it } from "vitest";
import { ageOn, certStatus, formatTenure, guardCompliance } from "@/lib/domain/employee";
import type { Employee, EmployeeDocument, LaborContract, Qualification } from "@/lib/domain/types";

const baseEmployee: Employee = {
  id: "e1", code: "NV0001", userId: null, branchId: "b1", fullName: "Nguyễn Văn An", gender: "male", dob: "1995-03-15",
  birthPlace: "Hà Nội", hometown: "Nam Định", ethnicity: "Kinh", nationality: "Việt Nam", idNumber: "999000000001",
  idIssueDate: "2021-05-01", idIssuePlace: "Cục CS QLHC về TTXH", socialInsuranceNo: null, phone: "0900000001", email: null,
  permanentAddress: "Nam Định", currentAddress: "Hà Nội", educationLevel: "upper_secondary", professionalLevel: null,
  heightCm: 170, weightKg: 65, bloodType: "O", healthCheckDate: "2026-06-01", photoUrl: null, jobTitle: "Nhân viên bảo vệ",
  hireDate: "2023-09-01", terminationDate: null, terminationReason: null, status: "active",
};
const cert = (expiryDate: string | null): Qualification => ({
  id: "q1", employeeId: "e1", qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: "NVBV-001",
  issuer: "PC06", issueDate: "2022-01-10", expiryDate,
});
const doc = (docType: EmployeeDocument["docType"]): EmployeeDocument => ({ id: docType, employeeId: "e1", docType, docNo: null, issueDate: null, expiryDate: null, fileName: `${docType}.pdf` });
const contract: LaborContract = { id: "c1", employeeId: "e1", contractNo: "HĐLĐ-001", laborType: "definite", signedDate: "2023-09-01", effectiveFrom: "2023-09-01", effectiveTo: "2027-08-31", status: "active", noticeDays: 30 };

describe("formatTenure", () => {
  it("năm và tháng", () => expect(formatTenure("2023-09-01", "2026-12-10")).toBe("3 năm 3 tháng"));
  it("chỉ tháng", () => expect(formatTenure("2026-07-01", "2026-12-10")).toBe("5 tháng"));
  it("chỉ năm", () => expect(formatTenure("2024-12-10", "2026-12-10")).toBe("2 năm"));
  it("dưới 1 tháng", () => expect(formatTenure("2026-11-20", "2026-12-10")).toBe("Dưới 1 tháng"));
});

describe("ageOn", () => {
  it("chưa tới sinh nhật trong năm", () => expect(ageOn("2008-12-11", "2026-12-10")).toBe(17));
  it("đúng sinh nhật", () => expect(ageOn("2008-12-10", "2026-12-10")).toBe(18));
});

describe("certStatus", () => {
  it("còn hạn", () => expect(certStatus("2027-06-01", "2026-12-10")).toBe("valid"));
  it("còn ≤ 30 ngày là sắp hết hạn", () => expect(certStatus("2027-01-09", "2026-12-10")).toBe("expiring"));
  it("đã hết hạn", () => expect(certStatus("2026-12-09", "2026-12-10")).toBe("expired"));
  it("không có", () => expect(certStatus(null, "2026-12-10")).toBe("none"));
});

describe("guardCompliance", () => {
  const today = "2026-12-10";
  it("đủ điều kiện khi có đủ giấy tờ", () => {
    const items = guardCompliance({ employee: baseEmployee, qualifications: [cert("2027-01-10")], documents: [doc("health_check"), doc("judicial_record")], contracts: [contract], today });
    expect(items.map((i) => i.key)).toEqual(["age18", "education", "health_check", "background", "guard_cert", "labor_contract"]);
    expect(items.every((i) => i.ok)).toBe(true);
  });
  it("báo thiếu giấy khám sức khỏe (dù có ngày khám) và chứng chỉ hết hạn", () => {
    const items = guardCompliance({ employee: baseEmployee, qualifications: [cert("2026-12-01")], documents: [doc("judicial_record")], contracts: [contract], today });
    const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
    expect(byKey.health_check!.ok).toBe(false);
    expect(byKey.guard_cert!.ok).toBe(false);
    expect(byKey.guard_cert!.detail).toContain("Hết hạn");
  });
  // Review cuối S2 (1a T3): hợp đồng ghi "active" nhưng đã quá effectiveTo không còn hiệu lực
  it("hợp đồng đã quá ngày kết thúc không tính là hợp đồng hiệu lực; còn hạn hoặc không thời hạn thì tính", () => {
    const run = (contracts: LaborContract[]) => guardCompliance({ employee: baseEmployee, qualifications: [], documents: [], contracts, today }).find((i) => i.key === "labor_contract")!;
    expect(run([{ ...contract, effectiveTo: "2026-12-09" }])).toMatchObject({ ok: false, detail: "Chưa có hợp đồng hiệu lực" });
    expect(run([{ ...contract, effectiveTo: "2026-12-10" }]).ok).toBe(true);
    expect(run([{ ...contract, effectiveTo: null }]).ok).toBe(true);
    expect(run([{ ...contract, effectiveTo: "2026-12-09" }, { ...contract, id: "c2", contractNo: "HĐLĐ-002", effectiveFrom: "2026-12-10", effectiveTo: null }])).toMatchObject({ ok: true, detail: "HĐLĐ-002" });
  });
  it("trình độ tiểu học không đạt (yêu cầu THCS)", () => {
    const items = guardCompliance({ employee: { ...baseEmployee, educationLevel: "primary" }, qualifications: [], documents: [], contracts: [], today });
    expect(items.find((i) => i.key === "education")!.ok).toBe(false);
  });
  it("chưa đủ 18 tuổi", () => {
    const items = guardCompliance({ employee: { ...baseEmployee, dob: "2009-01-01" }, qualifications: [], documents: [], contracts: [], today });
    expect(items.find((i) => i.key === "age18")!.ok).toBe(false);
  });
});
