import { describe, expect, it } from "vitest";
import {
  adjustmentSchema, attendanceEditSchema, attendanceManualSchema, companySchema, decisionSchema, leaveRequestSchema, payComponentSchema, payFormulaSchema,
  payRateSchema, serviceContractSchema, shiftTemplateSchema, staffingSchema, swapRequestSchema, templateSchema, userSchema,
} from "@/lib/domain/dot3-schemas";
import { FORM_SCHEMAS } from "@/lib/domain/form-schemas";

const msg = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, path: string) =>
  r.error?.issues.find((i) => i.path.join(".") === path)?.message;

describe("schema Đợt 3", () => {
  it("đã gộp vào FORM_SCHEMAS", () => {
    for (const k of ["leaveRequest", "attendanceManual", "payRate", "serviceContract", "user", "company"] as const) expect(FORM_SCHEMAS[k]).toBeDefined();
  });
  it("(P6) đơn nghỉ: ngày cuối trước ngày đầu, quá 60 ngày, lý do ngắn", () => {
    const base = { leaveType: "annual", startDate: "2026-12-14", endDate: "2026-12-15", reason: "Về quê" };
    expect(leaveRequestSchema.safeParse(base).success).toBe(true);
    expect(msg(leaveRequestSchema.safeParse({ ...base, endDate: "2026-12-13" }), "endDate")).toBe("Ngày cuối phải từ ngày bắt đầu trở đi");
    expect(msg(leaveRequestSchema.safeParse({ ...base, endDate: "2027-02-20" }), "endDate")).toBe("Mỗi đơn nghỉ tối đa 60 ngày");
    expect(msg(leaveRequestSchema.safeParse({ ...base, reason: "ốm" }), "reason")).toMatch(/ít nhất 5/);
  });
  it("quyết định: từ chối phải có lý do", () => {
    expect(decisionSchema.safeParse({ decision: "approve", note: "" }).success).toBe(true);
    expect(msg(decisionSchema.safeParse({ decision: "reject", note: "" }), "note")).toBe("Ghi lý do từ chối (ít nhất 5 ký tự)");
  });
  it("(C7, C8) chấm hộ: giờ ra sau giờ vào, không quá 16 giờ, có lý do", () => {
    const base = { employeeId: "e", siteId: "s", shiftAssignmentId: "", checkInDate: "2026-12-09", checkInTime: "18:00", checkOutDate: "2026-12-10", checkOutTime: "06:00", reason: "Điện thoại hỏng" };
    expect(attendanceManualSchema.safeParse(base).success).toBe(true);
    expect(msg(attendanceManualSchema.safeParse({ ...base, checkOutDate: "2026-12-09", checkOutTime: "17:00" }), "checkOutTime")).toBe("Giờ ra phải sau giờ vào");
    expect(msg(attendanceManualSchema.safeParse({ ...base, checkOutTime: "10:30" }), "checkOutTime")).toBe("Một lần chấm công không dài quá 16 giờ");
    expect(attendanceEditSchema.safeParse({ ...base, reason: "" }).success).toBe(false);
  });
  it("(L1, L3) đơn giá, công thức, khoản, điều chỉnh", () => {
    const rate = { target: "job_title", employeeId: "", jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: "28000", effectiveFrom: "2027-01-01", effectiveTo: "" };
    expect(payRateSchema.parse(rate)).toMatchObject({ hourlyRateVnd: 28_000, effectiveTo: null });
    expect(msg(payRateSchema.safeParse({ ...rate, hourlyRateVnd: "28000.5" }), "hourlyRateVnd")).toMatch(/số nguyên/);
    expect(msg(payRateSchema.safeParse({ ...rate, target: "employee" }), "employeeId")).toBe("Chọn nhân viên");
    expect(msg(payFormulaSchema.safeParse({ name: "Thử", expression: "gio_thuong * " }), "expression")).toBeTruthy();
    expect(payFormulaSchema.safeParse({ name: "Thử", expression: "gio_thuong * don_gia" }).success).toBe(true);
    expect(payComponentSchema.safeParse({ code: "pc_xang", name: "Phụ cấp", kind: "allowance" }).success).toBe(false);
    expect(adjustmentSchema.safeParse({ employeeId: "e", componentId: "c", amountVnd: "0", note: "Thưởng tết" }).success).toBe(false);
  });
  it("(H4, H-1, H-7) hợp đồng, mẫu, người dùng, cài đặt, ca mẫu", () => {
    const sc = { contractNo: "01/2027/HĐDV", title: "Dịch vụ bảo vệ", customerId: "c", projectIds: [], signedDate: "", effectiveFrom: "2027-01-01", effectiveTo: "2026-12-31", valueVnd: "", autoRenew: "khong", noticeDays: "30" };
    expect(msg(serviceContractSchema.safeParse(sc), "effectiveTo")).toBe("Ngày hết hạn phải sau ngày hiệu lực");
    expect(serviceContractSchema.parse({ ...sc, effectiveTo: "" })).toMatchObject({ valueVnd: null, autoRenew: false, effectiveTo: null });
    expect(templateSchema.safeParse({ code: "TPL-X", contractType: "service", name: "Mẫu X", body: "Xin chào {{Ten Khach}} – nội dung đủ dài" }).success).toBe(false);
    expect(msg(userSchema.safeParse({ username: "bv.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: "site:s-01", employeeId: "" }), "employeeId")).toMatch(/gắn với hồ sơ/);
    expect(companySchema.safeParse({ name: "Công ty", hotline: "0912345678", defaultGraceMinutes: "10" }).success).toBe(true);
    expect(shiftTemplateSchema.safeParse({ code: "CA-X", name: "Ca thử", startTime: "06:00", endTime: "06:00", breakMinutes: "0" }).success).toBe(false);
    expect(staffingSchema.safeParse({ shiftTemplateId: "t", daysOfWeek: [], headcount: "1", effectiveFrom: "2027-01-01", effectiveTo: "" }).success).toBe(false);
    expect(swapRequestSchema.safeParse({ fromAssignmentId: "a", toEmployeeId: "b", reason: "Bận việc nhà" }).success).toBe(true);
  });
});
