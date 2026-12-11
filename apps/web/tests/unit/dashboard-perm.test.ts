import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Permission } from "@/lib/domain/permissions";
import { dashboardData } from "@/lib/data/dashboard";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

// Vai trò kiểm thử riêng (không có trong hệ thống): có dashboard.read + patrol.read, thiếu employee.read.
// Chỉ mock `can` trong file này, không sửa bảng ROLE_PERMISSIONS dùng chung (Vòng N1, mục 5).
const TEST_ROLE = "kiem_thu_thieu_nhan_su";
const TEST_PERMS: Permission[] = ["dashboard.read", "patrol.read", "site.read", "report.read"];
vi.mock("@/lib/domain/permissions", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/domain/permissions")>();
  return { ...orig, can: (user: { role: string }, perm: Permission) => (user.role === TEST_ROLE ? TEST_PERMS.includes(perm) : orig.can(user as never, perm)) };
});

describe("tổng quan – thiếu employee.read", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("KPI và danh sách chứng chỉ là null (ẩn hẳn, không hiện 0); tuần tra vẫn có", () => {
    const base = ctxFor(IDS.users.commanderS1);
    const d = dashboardData({ ...base, user: { ...base.user, role: TEST_ROLE as never } });
    expect(d.certExpiring).toBeNull();
    expect(d.certExpired).toBeNull();
    expect(d.expiringList).toBeNull();
    expect(d.today).not.toBeNull();
    expect(d.bySite).toHaveLength(1);
  });
});
