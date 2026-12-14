import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { sitesInScope } from "@/lib/data/scope";
import { createUser, getUser, listUsers, roleMatrix, setUserLocked, updateUser } from "@/lib/data/users";
import { userForSession } from "@/lib/data/auth";
import { scopeKey } from "@/lib/domain/permissions";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

const freeEmployee = () => {
  const db = getDb();
  return db.employees.find((e) => e.status !== "terminated" && !db.users.some((u) => u.employeeId === e.id))!;
};

describe("Người dùng (H-1 → H-3, H-5)", () => {
  it("H-1: tạo tài khoản; trùng tên đăng nhập, bảo vệ không gắn nhân viên, nhân viên đã có tài khoản đều bị chặn", () => {
    const ctx = ctxFor(U.admin);
    const site = `site:${IDS.sites.s2}`;
    expect(createUser(ctx, { username: "admin", displayName: "Trùng tên", role: "hr", scopeKey: "company", employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { username: "Tên đăng nhập đã có" } });
    expect(createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: site, employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { employeeId: "Chỉ huy và bảo vệ phải gắn với hồ sơ nhân viên" } });
    const taken = getDb().users.find((u) => u.id === U.guardS1)!.employeeId!;
    expect(createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: site, employeeId: taken }))
      .toMatchObject({ ok: false, fieldErrors: { employeeId: "Nhân viên này đã có tài khoản baove.s01" } });
    expect(createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: "company", employeeId: freeEmployee().id }))
      .toMatchObject({ ok: false, fieldErrors: { scopeKey: "Vai trò Nhân viên bảo vệ dùng phạm vi một mục tiêu" } });
    const e = freeEmployee();
    const ok = createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: site, employeeId: e.id });
    expect(ok.ok).toBe(true);
    expect(e.userId).toBe(ok.ok ? ok.data.id : "");
    expect(getDb().audit.at(-1)).toMatchObject({ action: "user.create" });
    expect(() => listUsers(ctxFor(U.hr))).toThrow(ForbiddenError);
  });

  it("H-2: đổi quanly.hn sang chi nhánh HCM thì lần đọc sau thấy mục tiêu HCM; audit có trước/sau", () => {
    const db = getDb();
    const res = updateUser(ctxFor(U.admin), U.managerHn, { displayName: "Quản lý CN Hà Nội", role: "branch_manager", scopeKey: scopeKey({ type: "branch", branchId: IDS.branches.hcm }), employeeId: "" });
    expect(res.ok).toBe(true);
    const ctx = ctxFor(U.managerHn);
    const sites = sitesInScope(db, ctx.user.scope);
    expect(sites.length).toBeGreaterThan(0);
    expect(sites.every((s) => s.branchId === IDS.branches.hcm)).toBe(true);
    const a = db.audit.at(-1)!;
    expect(a.action).toBe("user.update");
    expect(a.before).toMatchObject({ scope: `branch:${IDS.branches.hn}` });
    expect(a.after).toMatchObject({ scope: `branch:${IDS.branches.hcm}` });
  });

  it("H-3: không tự khóa, không khóa quản trị cuối; khóa baove.s04 thì phiên coi như đăng xuất", () => {
    const admin = ctxFor(U.admin);
    expect(setUserLocked(admin, U.admin, true)).toEqual({ ok: false, error: "Không tự khóa tài khoản của mình." });
    const db = getDb();
    db.users.push({ ...db.users.find((u) => u.id === U.admin)!, id: "u-admin-2", username: "admin2" });
    expect(setUserLocked(ctxFor("u-admin-2"), U.admin, true).ok).toBe(true);
    // Phiên cũ của tài khoản vừa bị khóa không khóa được quản trị còn hoạt động cuối cùng
    expect(setUserLocked(admin, "u-admin-2", true)).toEqual({ ok: false, error: "Không khóa quản trị viên còn hoạt động cuối cùng." });
    expect(updateUser(ctxFor("u-admin-2"), "u-admin-2", { displayName: "Quản trị 2", role: "hr", scopeKey: "company", employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { role: "Không đổi vai trò của quản trị viên còn hoạt động cuối cùng" } });
    expect(setUserLocked(ctxFor("u-admin-2"), U.admin, false).ok).toBe(true);
    expect(getUser(admin, U.admin).can.lockBlock).toBe("Không tự khóa tài khoản của mình.");

    expect(setUserLocked(admin, U.guardS4, true).ok).toBe(true);
    expect(db.users.find((u) => u.id === U.guardS4)!.status).toBe("locked");
    expect(userForSession(db, U.guardS4)).toBeNull();
    expect(setUserLocked(admin, U.guardS4, false).ok).toBe(true);
    expect(userForSession(db, U.guardS4)?.id).toBe(U.guardS4);
  });

  it("H-5: ma trận quyền chỉ đọc đúng với ROLE_PERMISSIONS", () => {
    const m = roleMatrix();
    const payroll = m.find((g) => g.module === "payroll")!;
    expect(payroll.actions.find((a) => a.perm === "payroll.manage")!.roles).toMatchObject({ accountant: true, hr: false, admin: true });
    expect(m.flatMap((g) => g.actions).length).toBe(Object.keys(m.flatMap((g) => g.actions).reduce((o, a) => ({ ...o, [a.perm]: 1 }), {})).length);
  });
});
