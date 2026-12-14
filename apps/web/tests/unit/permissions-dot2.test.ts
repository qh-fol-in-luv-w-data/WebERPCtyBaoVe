import { describe, expect, it } from "vitest";
import { can, ROLE_PERMISSIONS, type Permission } from "@/lib/domain/permissions";
import { visibleNav } from "@/components/shell/nav-config";
import type { RoleCode } from "@/lib/domain/types";

const has = (role: RoleCode, perm: Permission) => can({ role }, perm);
/** Quyền Đợt 3 cố ý thêm vào các vai trò; phần Đợt 2 giữ nguyên */
const dot2 = (r: RoleCode) => ROLE_PERMISSIONS[r].filter((p) => !/^(shift|attendance|payroll|payslip|contract|audit)\./.test(p));
const hrefs = (role: RoleCode) => visibleNav({ role }).flatMap((g) => g.items.map((i) => i.href));

describe("quyền Đợt 2 (Q27, Q34)", () => {
  it("chỉ quản trị có quyền cấu hình mẫu báo cáo tuần và khảo sát", () => {
    const only = (p: Permission) => (Object.keys(ROLE_PERMISSIONS) as RoleCode[]).filter((r) => has(r, p));
    expect(only("weekly_report.configure")).toEqual(["admin"]);
    expect(only("survey.manage")).toEqual(["admin"]);
    expect(only("training.manage")).toEqual(["admin", "hr"]);
    expect(only("weekly_report.submit")).toEqual(["admin", "site_commander"]);
    expect(only("action.manage")).toEqual(["admin", "branch_manager"]);
  });
  it("bảo vệ chỉ thêm quyền học; kế toán không đổi", () => {
    expect(dot2("guard")).toEqual(["patrol.submit", "training.learn"]);
    expect(dot2("accountant")).toEqual(["dashboard.read", "employee.read", "employee.read_sensitive"]);
  });
  it("menu theo vai trò", () => {
    expect(hrefs("site_commander")).toEqual(expect.arrayContaining(["/su-co", "/bao-cao-tuan", "/khach-hang"]));
    expect(hrefs("site_commander")).not.toContain("/khao-sat");
    expect(hrefs("site_commander")).not.toContain("/dao-tao");
    expect(hrefs("hr")).toContain("/dao-tao");
    expect(hrefs("hr")).not.toContain("/su-co");
    expect(hrefs("accountant")).not.toContain("/dao-tao");
    expect(hrefs("branch_manager")).toEqual(expect.arrayContaining(["/su-co", "/bao-cao-tuan", "/dao-tao", "/khach-hang", "/khao-sat"]));
  });
});
