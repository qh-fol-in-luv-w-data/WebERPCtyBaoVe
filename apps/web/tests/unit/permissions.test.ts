import { describe, expect, it } from "vitest";
import { can, inScope, narrowScope, parseScopeKey, scopeKey } from "@/lib/domain/permissions";
import type { Scope } from "@/lib/domain/types";

const siteBranch = (id: string) => ({ s1: "b1", s2: "b1", s4: "b2" } as Record<string, string>)[id];

describe("can", () => {
  it("admin có mọi quyền", () => expect(can({ role: "admin" }, "system.admin")).toBe(true));
  it("chỉ huy không xem được dữ liệu nhạy cảm", () => expect(can({ role: "site_commander" }, "employee.read_sensitive")).toBe(false));
  it("nhân sự xem được dữ liệu nhạy cảm", () => expect(can({ role: "hr" }, "employee.read_sensitive")).toBe(true));
  it("bảo vệ chỉ nộp tuần tra", () => {
    expect(can({ role: "guard" }, "patrol.submit")).toBe(true);
    expect(can({ role: "guard" }, "employee.read")).toBe(false);
  });
});

describe("inScope", () => {
  const target = { branchId: "b1", siteIds: ["s1"] };
  it("company thấy tất cả", () => expect(inScope({ type: "company" }, target)).toBe(true));
  it("đúng chi nhánh", () => expect(inScope({ type: "branch", branchId: "b1" }, target)).toBe(true));
  it("khác chi nhánh", () => expect(inScope({ type: "branch", branchId: "b2" }, target)).toBe(false));
  it("đúng mục tiêu", () => expect(inScope({ type: "site", siteId: "s1" }, target)).toBe(true));
  it("khác mục tiêu", () => expect(inScope({ type: "site", siteId: "s2" }, target)).toBe(false));
});

describe("narrowScope", () => {
  it("admin thu hẹp về chi nhánh", () => {
    expect(narrowScope({ type: "company" }, { type: "branch", branchId: "b2" }, siteBranch)).toEqual({ type: "branch", branchId: "b2" });
  });
  it("quản lý chi nhánh b1 thu hẹp về mục tiêu s1 thuộc b1", () => {
    expect(narrowScope({ type: "branch", branchId: "b1" }, { type: "site", siteId: "s1" }, siteBranch)).toEqual({ type: "site", siteId: "s1" });
  });
  it("không được mở rộng ra ngoài phạm vi gốc", () => {
    const own: Scope = { type: "branch", branchId: "b1" };
    expect(narrowScope(own, { type: "company" }, siteBranch)).toEqual(own);
    expect(narrowScope(own, { type: "site", siteId: "s4" }, siteBranch)).toEqual(own);
  });
  it("null → phạm vi gốc", () => expect(narrowScope({ type: "site", siteId: "s1" }, null, siteBranch)).toEqual({ type: "site", siteId: "s1" }));
});

describe("scopeKey", () => {
  it("chuyển qua lại", () => {
    for (const s of [{ type: "company" }, { type: "branch", branchId: "b1" }, { type: "site", siteId: "s9" }] as Scope[]) {
      expect(parseScopeKey(scopeKey(s))).toEqual(s);
    }
  });
  it("chuỗi sai → null", () => expect(parseScopeKey("abc:1")).toBeNull());
});
