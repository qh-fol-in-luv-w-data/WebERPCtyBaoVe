import { beforeEach, describe, expect, it } from "vitest";
import { addContact, createCustomer, createSite, getCustomer, listCustomers, toggleContactFlag, updateCustomerLegal } from "@/lib/data/customers";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const mgr = () => ctxFor(IDS.users.managerHn);
const legal = { name: "Công ty Sao Mai (demo)", taxCode: "0107654321", address: "Ba Đình, Hà Nội" };
const contact = { fullName: "Đỗ Thị Mai", jobTitle: "Trưởng phòng hành chính", email: "mai.do@example.com", phone: "0910000009", receiveDailyReport: "co", receiveSurvey: "co" };

describe("data/customers", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách theo phạm vi, kèm kết quả khảo sát gần nhất", () => {
    const rows = listCustomers(mgr());
    expect(rows.map((r) => r.code)).toEqual(["KH01", "KH02"]);
    expect(rows[0]).toMatchObject({ activeProjects: 1, sites: 2, lastSurvey: { pass: false } });
    expect(rows[1]).toMatchObject({ sites: 1, lastSurvey: { pass: true } }); // S04 ở HCM, ngoài phạm vi
    expect(listCustomers(ctxFor(IDS.users.admin))).toHaveLength(3);
    expect(() => getCustomer(mgr(), "c-03")).toThrow(ForbiddenError);
    expect(() => getCustomer(mgr(), "c-la")).toThrow(NotFoundError);
    expect(listCustomers(ctxFor(IDS.users.commanderS1)).map((r) => r.code)).toEqual(["KH01"]);
  });
  it("không có quyền khảo sát thì không thấy kết quả khảo sát", () => {
    expect(listCustomers(ctxFor(IDS.users.hr))[0]!.lastSurvey).toBeNull();
    expect(getCustomer(ctxFor(IDS.users.hr), "c-01").surveys).toBeNull();
    expect(getCustomer(mgr(), "c-01").surveys!.map((s) => [s.periodLabel, s.pass])).toEqual([["2026-12", null], ["2026-11", false]]);
  });
  it("thêm khách hàng: mã tự sinh, mã số thuế không trùng, không tạo ở chi nhánh khác", () => {
    const r = createCustomer(mgr(), { ...legal, branchId: IDS.branches.hn });
    expect(r).toMatchObject({ ok: true, data: { code: "KH04" } });
    expect(createCustomer(mgr(), { ...legal, name: "Khác", branchId: IDS.branches.hn })).toMatchObject({ ok: false, fieldErrors: { taxCode: "Mã số thuế đã có ở KH04" } });
    expect(createCustomer(mgr(), { ...legal, taxCode: "0107654322", branchId: IDS.branches.hcm })).toMatchObject({ ok: false, fieldErrors: { branchId: expect.any(String) } });
    expect(() => createCustomer(ctxFor(IDS.users.hr), legal)).toThrow(ForbiddenError);
  });
  it("sửa thông tin pháp lý ghi audit; không ngừng hợp tác khi còn dự án chạy", () => {
    const c = getDb().customers[0]!;
    const base = { name: c.name, taxCode: c.taxCode, address: "Số 1 Cầu Giấy, Hà Nội" };
    expect(updateCustomerLegal(mgr(), c.id, { ...base, status: "active" }).ok).toBe(true);
    expect(getCustomer(mgr(), c.id).activity![0]).toMatchObject({ action: "customer.update", after: { address: "Số 1 Cầu Giấy, Hà Nội" } });
    expect(updateCustomerLegal(mgr(), c.id, { ...base, status: "inactive" })).toMatchObject({ ok: false, fieldErrors: { status: "Còn dự án đang chạy, kết thúc dự án trước" } });
  });
  it("chỉ huy và nhân sự không nhận nhật ký hoạt động của khách hàng", () => {
    addContact(mgr(), "c-01", contact);
    expect(getCustomer(mgr(), "c-01").activity!.length).toBeGreaterThan(0);
    expect(getCustomer(ctxFor(IDS.users.commanderS1), "c-01").activity).toBeNull();
    expect(getCustomer(ctxFor(IDS.users.hr), "c-01").activity).toBeNull();
  });
  it("người liên hệ: thêm và bật/tắt từng cờ nhận", () => {
    const r = addContact(mgr(), "c-01", contact);
    if (!r.ok) throw new Error(r.error);
    expect(getDb().contacts.at(-1)).toMatchObject({ customerId: "c-01", receiveDailyReport: true, receiveSurvey: true });
    expect(addContact(mgr(), "c-01", contact)).toMatchObject({ ok: false, fieldErrors: { email: "Email này đã có trong danh sách" } });
    expect(toggleContactFlag(mgr(), "c-01", r.data.id, "receiveSurvey")).toEqual({ ok: true, data: { value: false } });
    expect(() => toggleContactFlag(mgr(), "c-02", r.data.id, "receiveSurvey")).toThrow(NotFoundError);
  });
  it("thêm mục tiêu cho khách hàng", () => {
    expect(createSite(mgr(), "c-01", { name: "An Phú Plaza (demo)", address: "Tây Hồ, Hà Nội", branchId: IDS.branches.hn, lat: "21.06", lng: "105.82" })).toMatchObject({ ok: true, data: { code: "S06" } });
    expect(createSite(mgr(), "c-01", { name: "Sai tọa độ", address: "Tây Hồ", branchId: IDS.branches.hn, lat: "90", lng: "x" })).toMatchObject({ ok: false, fieldErrors: { lat: expect.any(String), lng: expect.any(String) } });
  });
});
