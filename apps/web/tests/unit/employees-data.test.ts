import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { addConduct, createEmployee, getEmployeeDetail, listEmployeeRows, removeDocument, updateEmployeeSection, updateQualification } from "@/lib/data/employees";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const newEmployee = {
  fullName: "Trần Văn Bình", gender: "male", dob: "1996-04-20", birthPlace: "Nam Định", hometown: "Nam Định", ethnicity: "Kinh", nationality: "Việt Nam",
  idNumber: "999123456789", idIssueDate: "2022-01-10", idIssuePlace: "Cục CS QLHC về TTXH", socialInsuranceNo: "",
  phone: "0912345678", email: "", permanentAddress: "Nam Định", currentAddress: "Hà Nội",
  emergencyName: "Nguyễn Thị Lan", emergencyRelation: "Vợ", emergencyPhone: "0912000111", family: [],
  educationLevel: "upper_secondary", professionalLevel: "",
  certDocNo: "NVBV-99999", certIssuer: "Phòng PC06", certIssueDate: "2025-06-01", certExpiryDate: "2030-06-01",
  branchId: IDS.branches.hn, jobTitle: "Nhân viên bảo vệ", hireDate: "2026-12-01",
};
const byCode = (code: string) => getDb().employees.find((e) => e.code === code)!;

describe("hồ sơ nhân sự – đọc", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chỉ huy s-01 chỉ thấy 7 người của s-01", () => {
    const rows = listEmployeeRows(ctxFor(IDS.users.commanderS1));
    expect(rows).toHaveLength(7);
    expect(new Set(rows.map((r) => r.siteId))).toEqual(new Set([IDS.sites.s1]));
  });
  it("NV0002 có chứng chỉ sắp hết hạn, NV0004 thiếu giấy khám trong danh sách", () => {
    const rows = listEmployeeRows(ctxFor(IDS.users.hr));
    expect(rows.find((r) => r.code === "NV0002")!.certStatus).toBe("expiring");
    expect(rows.find((r) => r.code === "NV0004")!.missing).toContain("Giấy khám sức khỏe");
  });
  it("chỉ huy s-01 mở hồ sơ người ở s-04 bị từ chối", () => {
    const atS4 = getDb().assignments.find((a) => a.siteId === IDS.sites.s4 && a.endDate === null)!.employeeId;
    expect(() => getEmployeeDetail(ctxFor(IDS.users.commanderS1), atS4)).toThrow(ForbiddenError);
  });
  it("hợp đồng chỉ có với quyền dữ liệu nhạy cảm; CCCD bị che với chỉ huy", () => {
    const id = byCode("NV0002").id;
    const asHr = getEmployeeDetail(ctxFor(IDS.users.hr), id);
    const asCmd = getEmployeeDetail(ctxFor(IDS.users.commanderS1), id);
    expect(asHr.contracts).not.toBeNull();
    expect(asCmd.contracts).toBeNull();
    expect(asHr.idNumberDisplay).toBe(asHr.employee.idNumber);
    expect(asCmd.idNumberDisplay).toMatch(/^999•+\d{3}$/);
    expect(asCmd.employee.idNumber).not.toBe(asHr.employee.idNumber);
    expect(asCmd.employee.idNumber).toMatch(/^999•+\d{3}$/);
    expect(asHr.employee.idNumber).toBe(byCode("NV0002").idNumber);
    expect(getDb().employees.find((x) => x.id === id)!.idNumber).toBe(asHr.employee.idNumber);
    expect(getEmployeeDetail(ctxFor(IDS.users.admin), id).employee.idNumber).toBe(asHr.employee.idNumber);
  });
  it("quá trình công tác mới nhất trước, dòng hiện hành đánh dấu", () => {
    const d = getEmployeeDetail(ctxFor(IDS.users.hr), byCode("NV0002").id);
    expect(d.history[0]!.current).toBe(true);
    const froms = d.history.map((h) => h.from);
    expect([...froms].sort().reverse()).toEqual(froms);
  });
});

describe("hồ sơ nhân sự – ghi", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("tạo hồ sơ: mã kế tiếp, liên hệ khẩn cấp, chứng chỉ, audit", () => {
    const ctx = ctxFor(IDS.users.hr);
    const res = createEmployee(ctx, newEmployee);
    expect(res).toMatchObject({ ok: true, data: { code: "NV0041" } });
    if (!res.ok) return;
    const d = getEmployeeDetail(ctx, res.data.id);
    expect(d.emergency?.fullName).toBe("Nguyễn Thị Lan");
    expect(d.guardCert?.docNo).toBe("NVBV-99999");
    expect(d.activity[0]!.summary).toBe("Tạo hồ sơ");
    expect(listEmployeeRows(ctx).some((r) => r.code === "NV0041")).toBe(true);
  });
  it("tạo hồ sơ thiếu CCCD trả lỗi đúng trường", () => {
    const res = createEmployee(ctxFor(IDS.users.hr), { ...newEmployee, idNumber: "" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.idNumber).toBe("Số CCCD gồm 12 chữ số");
  });
  it("trùng CCCD bị chặn", () => {
    const res = createEmployee(ctxFor(IDS.users.hr), { ...newEmployee, idNumber: byCode("NV0001").idNumber });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.idNumber).toMatch(/đã có trong hồ sơ NV0001/);
  });
  it("trùng CCCD: quản lý HN (thiếu quyền nhạy cảm) với CCCD của chi nhánh khác chỉ nhận thông báo chung, không lộ mã hồ sơ", () => {
    const other = getDb().employees.find((x) => x.branchId !== IDS.branches.hn)!;
    const res = createEmployee(ctxFor(IDS.users.managerHn), { ...newEmployee, idNumber: other.idNumber });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors?.idNumber).toBe("Số CCCD này đã có trong hệ thống");
      expect(res.fieldErrors?.idNumber).not.toContain(other.code);
    }
    expect(getDb().employees.filter((x) => x.idNumber === other.idNumber)).toHaveLength(1);
  });
  it("trùng CCCD: nhân sự (đủ quyền và phạm vi) thấy mã hồ sơ; sửa CCCD (idDocs) cũng dùng đúng quy tắc", () => {
    const hr = ctxFor(IDS.users.hr);
    const res = createEmployee(hr, { ...newEmployee, idNumber: byCode("NV0001").idNumber });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.idNumber).toBe("Số CCCD này đã có trong hồ sơ NV0001");
    const e = getDb().employees.find((x) => x.code !== "NV0001")!;
    const upd = updateEmployeeSection(hr, e.id, "idDocs", { idNumber: byCode("NV0001").idNumber, idIssueDate: e.idIssueDate, idIssuePlace: e.idIssuePlace, socialInsuranceNo: "" });
    expect(upd.ok).toBe(false);
    if (!upd.ok) expect(upd.fieldErrors?.idNumber).toBe("Số CCCD này đã có trong hồ sơ NV0001");
  });
  it("chỉ huy không tạo được; quản lý HN không tạo được hồ sơ chi nhánh HCM", () => {
    expect(() => createEmployee(ctxFor(IDS.users.commanderS1), newEmployee)).toThrow(ForbiddenError);
    expect(() => createEmployee(ctxFor(IDS.users.managerHn), { ...newEmployee, branchId: IDS.branches.hcm })).toThrow(ForbiddenError);
  });
  it("sửa section chỉ ghi trường đổi, audit có trước/sau", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0006");
    const oldAddress = e.currentAddress;
    const res = updateEmployeeSection(ctx, e.id, "contact", { phone: e.phone, email: e.email ?? "", permanentAddress: e.permanentAddress, currentAddress: "12 Trần Duy Hưng, Hà Nội" });
    expect(res.ok).toBe(true);
    const entry = getDb().audit.at(-1)!;
    expect(entry.before).toEqual({ currentAddress: oldAddress });
    expect(entry.after).toEqual({ currentAddress: "12 Trần Duy Hưng, Hà Nội" });
    expect(entry.summary).toMatch(/^Sửa Liên hệ và địa chỉ: Nơi ở hiện tại ".*" → "12 Trần Duy Hưng, Hà Nội"$/);
  });
  it("sửa không đổi gì thì không ghi audit", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0006");
    const before = getDb().audit.length;
    updateEmployeeSection(ctx, e.id, "contact", { phone: e.phone, email: e.email ?? "", permanentAddress: e.permanentAddress, currentAddress: e.currentAddress });
    expect(getDb().audit.length).toBe(before);
  });
  it("số điện thoại sai trả lỗi trường", () => {
    const e = byCode("NV0006");
    const res = updateEmployeeSection(ctxFor(IDS.users.hr), e.id, "contact", { phone: "123", email: "", permanentAddress: "x", currentAddress: "y" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.phone).toBeDefined();
  });
  it("đổi hạn chứng chỉ NVBV còn 20 ngày → sắp hết hạn; xóa giấy khám → thiếu điều kiện", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0010");
    const q = getDb().qualifications.find((x) => x.employeeId === e.id && x.qualType === "security_guard_cert")!;
    expect(updateQualification(ctx, e.id, q.id, { qualType: q.qualType, name: q.name, docNo: q.docNo ?? "", issuer: q.issuer, issueDate: q.issueDate, expiryDate: "2026-12-30" }).ok).toBe(true);
    const doc = getDb().documents.find((d) => d.employeeId === e.id && d.docType === "health_check")!;
    expect(removeDocument(ctx, e.id, doc.id).ok).toBe(true);
    const d = getEmployeeDetail(ctx, e.id);
    expect(d.certStatus).toBe("expiring");
    expect(d.compliance.find((c) => c.key === "health_check")!.ok).toBe(false);
    expect(listEmployeeRows(ctx).find((r) => r.id === e.id)!.certStatus).toBe("expiring");
  });
  it("thêm khen thưởng hiện trong hồ sơ, audit ghi lại", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0010");
    const res = addConduct(ctx, e.id, { kind: "reward", eventDate: "2026-12-05", title: "Nhân viên tiêu biểu tháng", description: "Hỗ trợ KH xử lý sự cố", decisionNo: "15/2026/QĐ-KT", siteId: "" });
    expect(res.ok).toBe(true);
    const d = getEmployeeDetail(ctx, e.id);
    expect(d.rewards[0]!.title).toBe("Nhân viên tiêu biểu tháng");
    expect(d.activity[0]!.summary).toBe("Thêm khen thưởng: Nhân viên tiêu biểu tháng");
  });
  it("chuyển vị trí sang chi nhánh không tồn tại trả lỗi trường, hồ sơ vẫn đọc được", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0006");
    const res = updateEmployeeSection(ctx, e.id, "position", { branchId: "b-khong-co", jobTitle: e.jobTitle, hireDate: e.hireDate });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.branchId).toBe("Chọn chi nhánh");
    expect(() => getEmployeeDetail(ctx, e.id)).not.toThrow();
  });
  it("khen thưởng gắn mục tiêu không tồn tại bị từ chối; mục tiêu ngoài phạm vi bị chặn", () => {
    const conduct = { kind: "reward", eventDate: "2026-12-05", title: "Khen", description: "Nội dung", decisionNo: "" };
    const hr = ctxFor(IDS.users.hr);
    const e = byCode("NV0010");
    const unknown = addConduct(hr, e.id, { ...conduct, siteId: "s-khong-co" });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.fieldErrors?.siteId).toBeDefined();
    const mgr = ctxFor(IDS.users.managerHn);
    const inHn = getDb().employees.find((x) => x.branchId === IDS.branches.hn && x.status === "active")!;
    const otherSite = getDb().sites.find((x) => x.branchId !== IDS.branches.hn)!;
    expect(() => addConduct(mgr, inHn.id, { ...conduct, siteId: otherSite.id })).toThrow(ForbiddenError);
    expect(addConduct(hr, e.id, { ...conduct, siteId: otherSite.id }).ok).toBe(true);
  });
  it("sửa CCCD cần quyền xem nhạy cảm: quản lý chi nhánh bị chặn, hồ sơ không đổi; nhân sự vẫn sửa được", () => {
    const e = getDb().employees.find((x) => x.branchId === IDS.branches.hn && x.code !== "NV0002")!;
    const before = e.idNumber;
    const base = { idIssueDate: e.idIssueDate, idIssuePlace: e.idIssuePlace, socialInsuranceNo: "" };
    const otherHolder = getDb().employees.find((x) => x.id !== e.id)!;
    expect(() => updateEmployeeSection(ctxFor(IDS.users.managerHn), e.id, "idDocs", { ...base, idNumber: "999000111222" })).toThrow(ForbiddenError);
    expect(() => updateEmployeeSection(ctxFor(IDS.users.managerHn), e.id, "idDocs", { ...base, idNumber: otherHolder.idNumber })).toThrow(ForbiddenError);
    expect(e.idNumber).toBe(before);
    expect(updateEmployeeSection(ctxFor(IDS.users.hr), e.id, "idDocs", { ...base, idNumber: "999000111222" }).ok).toBe(true);
    expect(e.idNumber).toBe("999000111222");
  });
});
