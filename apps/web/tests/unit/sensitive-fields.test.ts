import { beforeEach, describe, expect, it } from "vitest";
import { getEmployeeDetail, removeDocument, updateEmployeeSection } from "@/lib/data/employees";
import { exportLaborBookCsv, laborBookRows } from "@/lib/data/labor-book";
import { buildProfileSheets } from "@/lib/data/profiles";
import { SENSITIVE_MASK } from "@/lib/domain/employee-schema";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

// S13 (chủ sản phẩm quyết M8): mã số BHXH và số HĐLĐ chỉ người có employee.read_sensitive mới thấy, trên mọi đường đọc.
// Nhân sự (hr) có quyền; quản lý chi nhánh HN và chỉ huy không có.
const emp = () => getDb().employees.find((e) => e.code === "NV0002")!;
const contractOf = (id: string) => getDb().laborContracts.find((c) => c.employeeId === id)!;
const raw = () => ({ bhxh: emp().socialInsuranceNo!, hd: contractOf(emp().id).contractNo, cccd: emp().idNumber });
const NO_SENSITIVE = [IDS.users.managerHn, IDS.users.commanderS1];

describe("S13 – BHXH và số HĐ ẩn với người thiếu employee.read_sensitive", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chi tiết hồ sơ: không có quyền → BHXH che, số HĐ không có trong toàn bộ dữ liệu trả về (kể cả tab tuân thủ)", () => {
    const r = raw();
    expect(r.bhxh).toMatch(/^\d{10}$/);
    for (const u of NO_SENSITIVE) {
      const d = getEmployeeDetail(ctxFor(u), emp().id);
      expect(d.employee.socialInsuranceNo).toBe(SENSITIVE_MASK);
      expect(d.compliance.find((c) => c.key === "labor_contract")).toMatchObject({ ok: true, detail: SENSITIVE_MASK });
      const json = JSON.stringify(d);
      expect(json).not.toContain(r.bhxh);
      expect(json).not.toContain(r.hd);
      expect(json).not.toContain(r.cccd);   // kể cả số giấy tờ CCCD đính kèm
    }
  });
  it("chi tiết hồ sơ: có quyền → thấy BHXH, số HĐ ở tab hợp đồng và tab tuân thủ", () => {
    const r = raw();
    const d = getEmployeeDetail(ctxFor(IDS.users.hr), emp().id);
    expect(d.employee.socialInsuranceNo).toBe(r.bhxh);
    expect(d.contracts![0]!.contractNo).toBe(r.hd);
    expect(d.compliance.find((c) => c.key === "labor_contract")!.detail).toBe(r.hd);
    expect(d.documents.find((x) => x.docType === "id_card")!.docNo).toBe(r.cccd);
  });
  it("người thiếu quyền vẫn biết có/không có BHXH (không hiện trống gây hiểu nhầm)", () => {
    emp().socialInsuranceNo = null;
    expect(getEmployeeDetail(ctxFor(IDS.users.managerHn), emp().id).employee.socialInsuranceNo).toBeNull();
  });
  it("sổ quản lý lao động và CSV: không có quyền → che; có quyền → thấy", () => {
    const r = raw();
    const mgr = laborBookRows(ctxFor(IDS.users.managerHn), { branchId: null }).find((x) => x.employeeId === emp().id)!;
    expect(mgr.cells[4]).toContain(SENSITIVE_MASK);
    expect(mgr.cells[6]).toBe(`Có – mã số ${SENSITIVE_MASK}`);
    expect(mgr.cells.join("|")).not.toContain(r.bhxh);
    expect(mgr.cells.join("|")).not.toContain(r.hd);
    const csv = exportLaborBookCsv(ctxFor(IDS.users.managerHn), null).csv;
    expect(csv).not.toContain(r.bhxh);
    expect(csv).not.toContain(r.hd);
    const hr = laborBookRows(ctxFor(IDS.users.hr), { branchId: null }).find((x) => x.employeeId === emp().id)!;
    expect(hr.cells[4]).toContain(`số ${r.hd}`);
    expect(hr.cells[6]).toBe(`Có – mã số ${r.bhxh}`);
    expect(exportLaborBookCsv(ctxFor(IDS.users.hr), null).csv).toContain(r.bhxh);
  });
  it("phiếu lý lịch (xuất + xem trước): không chứa BHXH/số HĐ với cả hai loại người dùng; CCCD chỉ đủ khi có quyền", () => {
    const r = raw();
    const mgr = JSON.stringify(buildProfileSheets(ctxFor(IDS.users.managerHn), [emp().id]));
    expect(mgr).not.toContain(r.bhxh);
    expect(mgr).not.toContain(r.hd);
    expect(mgr).not.toContain(r.cccd);
    const hr = JSON.stringify(buildProfileSheets(ctxFor(IDS.users.hr), [emp().id]));
    expect(hr).toContain(r.cccd);
  });
  it("audit: sửa BHXH không ghi số thật vào tóm tắt/trước/sau; người thiếu quyền không đọc được qua hoạt động", () => {
    const old = raw().bhxh;
    const e = emp();
    const res = updateEmployeeSection(ctxFor(IDS.users.hr), e.id, "idDocs", { idNumber: e.idNumber, idIssueDate: e.idIssueDate, idIssuePlace: e.idIssuePlace, socialInsuranceNo: "7912345678" });
    expect(res.ok).toBe(true);
    const entry = getDb().audit.at(-1)!;
    const json = JSON.stringify(entry);
    expect(json).not.toContain(old);
    expect(json).not.toContain("7912345678");
    expect(entry.summary).toContain(`Mã số BHXH "${SENSITIVE_MASK}" → "${SENSITIVE_MASK}"`);
    expect(JSON.stringify(getEmployeeDetail(ctxFor(IDS.users.managerHn), e.id).activity)).not.toContain("7912345678");
    // Người có quyền vẫn thấy giá trị mới ở hồ sơ
    expect(getEmployeeDetail(ctxFor(IDS.users.hr), e.id).employee.socialInsuranceNo).toBe("7912345678");
  });
  it("audit xóa giấy tờ CCCD không lưu số CCCD đầy đủ", () => {
    const e = emp();
    const doc = getDb().documents.find((d) => d.employeeId === e.id && d.docType === "id_card")!;
    expect(removeDocument(ctxFor(IDS.users.hr), e.id, doc.id).ok).toBe(true);
    expect(JSON.stringify(getDb().audit.at(-1))).not.toContain(e.idNumber);
  });
});
