import { describe, expect, it } from "vitest";
import { can, ROLE_PERMISSIONS, type Permission } from "@/lib/domain/permissions";
import type { RoleCode } from "@/lib/domain/types";

const DOT3: Permission[] = [
  "shift.read", "shift.manage", "shift.approve", "shift.self",
  "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "attendance.approve_pay",
  "payroll.read", "payroll.manage", "payslip.self",
  "contract.read", "contract.service.read", "contract.service.manage", "contract.labor.read", "contract.labor.manage", "contract.template.manage",
  "audit.read",
];
const EXPECT: Record<RoleCode, Permission[]> = {
  admin: DOT3,
  branch_manager: ["shift.read", "shift.manage", "shift.approve", "attendance.read", "attendance.record", "attendance.approve_time", "contract.read", "contract.service.read", "contract.service.manage"],
  hr: ["shift.read", "attendance.read", "contract.read", "contract.labor.read", "contract.labor.manage", "contract.template.manage"],
  accountant: ["attendance.read", "attendance.approve_pay", "payroll.read", "payroll.manage", "contract.read", "contract.service.read"],
  site_commander: ["shift.read", "shift.approve", "shift.self", "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "payslip.self"],
  guard: ["shift.self", "attendance.self", "payslip.self"],
};

describe("quyền Đợt 3 (spec Đợt 3 mục 4)", () => {
  it("mỗi vai trò có đúng tập quyền Đợt 3", () => {
    for (const role of Object.keys(EXPECT) as RoleCode[]) {
      expect(ROLE_PERMISSIONS[role].filter((p) => DOT3.includes(p)).sort()).toEqual([...EXPECT[role]].sort());
    }
  });
  it("NFR-1: chỉ nhân sự và quản trị xem hợp đồng lao động; chỉ kế toán và quản trị xem lương", () => {
    const roles = Object.keys(EXPECT) as RoleCode[];
    expect(roles.filter((r) => can({ role: r }, "contract.labor.read")).sort()).toEqual(["admin", "hr"]);
    expect(roles.filter((r) => can({ role: r }, "payroll.read")).sort()).toEqual(["accountant", "admin"]);
  });
  it("audit log chỉ quản trị", () => {
    expect((Object.keys(EXPECT) as RoleCode[]).filter((r) => can({ role: r }, "audit.read"))).toEqual(["admin"]);
  });
});
