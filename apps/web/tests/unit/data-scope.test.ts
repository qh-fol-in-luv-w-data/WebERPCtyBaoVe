import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDb } from "@/lib/mock/store";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { employeeTarget, employeesInScope, scopeOptions, sitesInScope } from "@/lib/data/scope";

describe("scope", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chi nhánh HN có 3 mục tiêu", () => {
    expect(sitesInScope(getDb(), { type: "branch", branchId: IDS.branches.hn }).map((s) => s.id)).toEqual([IDS.sites.s1, IDS.sites.s2, IDS.sites.s3]);
  });
  it("phạm vi mục tiêu s1 chỉ thấy nhân viên đang điều động tại s1", () => {
    const list = employeesInScope(getDb(), { type: "site", siteId: IDS.sites.s1 });
    expect(list).toHaveLength(7);
    for (const e of list) expect(employeeTarget(getDb(), e.id).siteIds).toContain(IDS.sites.s1);
  });
  it("company thấy cả nhân viên đã nghỉ việc", () => {
    expect(employeesInScope(getDb(), { type: "company" })).toHaveLength(40);
  });
  it("lựa chọn phạm vi của quản lý HN không có chi nhánh HCM", () => {
    const user = getDb().users.find((u) => u.id === IDS.users.managerHn)!;
    const keys = scopeOptions(getDb(), user).map((o) => o.key);
    expect(keys).toContain(`branch:${IDS.branches.hn}`);
    expect(keys).toContain(`site:${IDS.sites.s1}`);
    expect(keys).not.toContain("company");
    expect(keys).not.toContain(`site:${IDS.sites.s4}`);
  });
});
