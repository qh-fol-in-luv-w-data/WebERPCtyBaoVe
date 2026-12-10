import { describe, expect, it } from "vitest";
import { contactSchema, createEmployeeSchema, guardCertSchema, idDocsSchema, maskIdNumber, qualificationSchema } from "@/lib/domain/employee-schema";

const validCreate = {
  fullName: "Trần Văn Bình", gender: "male", dob: "1996-04-20", birthPlace: "Nam Định", hometown: "Nam Định", ethnicity: "Kinh", nationality: "Việt Nam",
  idNumber: "999123456789", idIssueDate: "2022-01-10", idIssuePlace: "Cục CS QLHC về TTXH", socialInsuranceNo: "",
  phone: "0912345678", email: "", permanentAddress: "Nam Định", currentAddress: "Hà Nội",
  emergencyName: "Nguyễn Thị Lan", emergencyRelation: "Vợ", emergencyPhone: "0912000111",
  family: [{ relation: "Bố", fullName: "Trần Văn Cường", birthYear: "1965", occupation: "Làm ruộng", address: "Nam Định" }],
  educationLevel: "upper_secondary", professionalLevel: "",
  certDocNo: "", certIssuer: "", certIssueDate: "", certExpiryDate: "",
  branchId: "b-hn", jobTitle: "Nhân viên bảo vệ", hireDate: "2026-12-01",
};

describe("employee-schema", () => {
  it("hồ sơ hợp lệ: chuỗi rỗng tùy chọn thành null, năm sinh thành số", () => {
    const r = createEmployeeSchema.safeParse(validCreate);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBeNull();
      expect(r.data.socialInsuranceNo).toBeNull();
      expect(r.data.family[0]!.birthYear).toBe(1965);
    }
  });
  it("CCCD phải 12 số và là số giả 999… trong bản demo", () => {
    const short = idDocsSchema.safeParse({ ...validCreate, idNumber: "1234" });
    expect(short.success).toBe(false);
    expect(short.error!.issues[0]!.message).toBe("Số CCCD gồm 12 chữ số");
    const real = idDocsSchema.safeParse({ ...validCreate, idNumber: "001234567890" });
    expect(real.error!.issues[0]!.message).toBe("Bản demo chỉ nhận CCCD giả bắt đầu bằng 999");
  });
  it("số điện thoại và email", () => {
    expect(contactSchema.safeParse({ ...validCreate, phone: "12345" }).error!.issues[0]!.message).toBe("Số điện thoại gồm 10 chữ số, bắt đầu bằng 0");
    expect(contactSchema.safeParse({ ...validCreate, email: "abc" }).error!.issues[0]!.message).toBe("Email không hợp lệ");
  });
  it("chứng chỉ NVBV: đã nhập một trường thì phải đủ số, ngày cấp, ngày hết hạn", () => {
    const r = guardCertSchema.safeParse({ certDocNo: "NVBV-1", certIssuer: "", certIssueDate: "", certExpiryDate: "" });
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["certIssuer", "certIssueDate", "certExpiryDate"]));
    expect(guardCertSchema.safeParse({ certDocNo: "", certIssuer: "", certIssueDate: "", certExpiryDate: "" }).success).toBe(true);
  });
  it("chứng chỉ: ngày hết hạn không trước ngày cấp", () => {
    const r = qualificationSchema.safeParse({ qualType: "certificate", name: "PCCC", docNo: "", issuer: "CS PCCC", issueDate: "2026-01-10", expiryDate: "2025-01-10" });
    expect(r.error!.issues[0]!.message).toBe("Ngày hết hạn phải sau ngày cấp");
  });
  it("che số CCCD", () => expect(maskIdNumber("999123456789")).toBe("999•••••••789"));
});
