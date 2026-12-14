import { beforeEach, describe, expect, it } from "vitest";
import { listAudit } from "@/lib/data/audit-log";
import { recordAudit } from "@/lib/data/audit";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import { addHoliday, removeHoliday, saveShiftTemplate, setBranchActive } from "@/lib/data/settings";
import { createUser } from "@/lib/data/users";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("system guards (users, settings, audit)", () => {
  it("không tạo được người dùng với chi nhánh đã tắt", () => {
    const db = getDb();
    const admin = ctxFor(U.admin);
    for (const s of db.sites.filter((x) => x.branchId === IDS.branches.hcm)) s.status = "inactive";
    expect(setBranchActive(admin, IDS.branches.hcm, false).ok).toBe(true);
    expect(createUser(admin, { username: "ql.hcm2", displayName: "Quản lý HCM 2", role: "branch_manager", scopeKey: `branch:${IDS.branches.hcm}`, employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { scopeKey: expect.stringContaining("tắt") } });
  });

  it("cài đặt: chặn nghỉ giữa ca >= thời lượng ca và chặn sửa ngày lễ trong kỳ khóa", () => {
    const admin = ctxFor(U.admin);
    expect(saveShiftTemplate(admin, { code: "CA-TEST", name: "Ca lỗi nghỉ", startTime: "08:00", endTime: "10:00", breakMinutes: "120" }))
      .toMatchObject({ ok: false, fieldErrors: { breakMinutes: expect.any(String) } });

    const pastClock = { ...admin, now: new Date("2026-10-01T09:00:00+07:00") };
    expect(() => addHoliday(pastClock, { date: "2026-11-15", name: "Ngày lễ trong kỳ khóa" })).toThrow(PayrollLockedError);
    getDb().holidays.push({ date: "2026-11-20", name: "Lễ test" });
    expect(() => removeHoliday(pastClock, "2026-11-20")).toThrow(PayrollLockedError);
  });

  it("audit log xếp bản ghi cùng thời điểm theo thứ tự mới nhất trước", () => {
    const db = getDb();
    recordAudit(db, { userId: U.admin, action: "user.lock", entityType: "user", entityId: "u-1", summary: "Thứ nhất", before: null, after: null });
    recordAudit(db, { userId: U.admin, action: "user.unlock", entityType: "user", entityId: "u-1", summary: "Thứ hai", before: null, after: null });
    const rows = listAudit(ctxFor(U.admin), { module: "user" }).rows;
    expect(rows[0]!.summary).toBe("Thứ hai");
    expect(rows[1]!.summary).toBe("Thứ nhất");
  });
});
