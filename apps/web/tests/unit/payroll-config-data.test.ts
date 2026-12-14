import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { activateFormula, addComponent, addPayRate, createFormulaDraft, listComponents, listFormulas, listPayRates, ratesForEmployee, setComponentActive, testFormula } from "@/lib/data/payroll-config";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const acc = () => ctxFor(U.accountant);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("đơn giá", () => {
  it("L1: chồng khoảng với đơn giá cùng người → lỗi nêu đơn giá bị chồng", () => {
    const res = addPayRate(acc(), { target: "employee", employeeId: "e-0002", jobTitle: "", hourlyRateVnd: "33000", effectiveFrom: "2026-12-20", effectiveTo: "2026-12-25" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe("Khoảng hiệu lực chồng với đơn giá: 32.000 ₫/giờ từ 05/12/2026.");
      expect(res.fieldErrors?.effectiveFrom).toBeTruthy();
    }
  });

  it("đổi mốc: đơn giá mới để ngỏ đóng đơn giá cũ vào hôm trước", () => {
    const res = addPayRate(acc(), { target: "job_title", employeeId: "", jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: "29000", effectiveFrom: "2027-01-01", effectiveTo: "" });
    expect(res.ok && res.data.closed).toBe("pr-bv");
    expect(getDb().payRates.find((r) => r.id === "pr-bv")!.effectiveTo).toBe("2026-12-31");
    expect(getDb().audit.map((a) => a.action)).toEqual(expect.arrayContaining(["pay_rate.close", "pay_rate.create"]));
  });

  it("danh sách lọc theo đối tượng, đánh dấu hiện hành và đã khóa", () => {
    const own = listPayRates(acc(), { target: "employee" });
    expect(own.every((r) => r.target === "employee")).toBe(true);
    const a = own.find((r) => r.id === "pr-nv0002-a")!, b = own.find((r) => r.id === "pr-nv0002-b")!;
    expect([a.current, a.locked, b.current, b.locked]).toEqual([false, true, true, false]);
    expect(listPayRates(acc(), { target: "job_title" }).map((r) => r.label).sort()).toEqual(["Chỉ huy mục tiêu", "Nhân viên bảo vệ"]);
  });

  it("hồ sơ nhân viên: đơn giá hiện hành theo người trước, theo chức danh sau", () => {
    expect(ratesForEmployee(acc(), "e-0002").current).toMatchObject({ id: "pr-nv0002-b", source: "employee", hourlyRateVnd: 32_000 });
    expect(ratesForEmployee(acc(), "e-0005").current).toMatchObject({ id: "pr-bv", source: "job_title" });
    expect(ratesForEmployee(acc(), "e-0002").history.map((r) => r.id)).toEqual(["pr-nv0002-b", "pr-nv0002-a", "pr-bv"]);
    expect(() => ratesForEmployee(ctxFor(U.hr), "e-0002")).toThrow(ForbiddenError);
  });
});

describe("công thức", () => {
  it("ô thử trả kết quả hoặc lỗi kèm vị trí", () => {
    expect(testFormula("gio_thuong * don_gia", { gio_thuong: 8, don_gia: 30_000 })).toEqual({ ok: true, value: 240_000 });
    const bad = testFormula("gio_thuong * luong", { gio_thuong: 8 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.pos).toBe(13);
  });

  it("chỉ kích hoạt bản nháp; mỗi lúc một bản đang dùng", () => {
    const d = createFormulaDraft(acc(), { name: "Bản thử", expression: "gio_thuong * don_gia" });
    if (!d.ok) throw new Error("phải tạo được bản nháp");
    expect(listFormulas(acc()).map((f) => [f.version, f.status])).toEqual([[1, "active"], [2, "draft"]]);
    expect(activateFormula(acc(), d.data.id).ok).toBe(true);
    expect(activateFormula(acc(), d.data.id)).toEqual({ ok: false, error: "Chỉ kích hoạt được bản nháp." });
    expect(listFormulas(acc()).filter((f) => f.status === "active").map((f) => f.version)).toEqual([2]);
    expect(() => createFormulaDraft(ctxFor(U.hr), { name: "x", expression: "1" })).toThrow(ForbiddenError);
  });
});

describe("khoản lương", () => {
  it("thêm khoản, trùng mã báo lỗi, ngừng dùng được trừ lương giờ công", () => {
    expect(addComponent(acc(), { code: "PC_XANG", name: "Xăng", kind: "allowance" })).toMatchObject({ ok: false, fieldErrors: { code: "Mã khoản đã có" } });
    const res = addComponent(acc(), { code: "KT_BHXH", name: "Bảo hiểm xã hội phần người lao động", kind: "deduction" });
    expect(res.ok).toBe(true);
    const luong = getDb().payComponents.find((c) => c.code === "LUONG_GIO")!;
    expect(setComponentActive(acc(), luong.id, false).ok).toBe(false);
    if (res.ok) expect(setComponentActive(acc(), res.data.id, false).ok).toBe(true);
    const rows = listComponents(acc());
    expect(rows.at(-1)).toMatchObject({ code: "KT_BHXH", active: false });
    expect(rows.find((c) => c.code === "PC_XANG")!.usedCount).toBeGreaterThan(0);
  });
});
