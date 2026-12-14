import { beforeEach, describe, expect, it } from "vitest";
import { approvePay, checkIn, currentShiftFor, editTimes, listAttendance, recordManual, rejectRecords } from "@/lib/data/attendance";
import { ForbiddenError } from "@/lib/data/errors";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import type { Ctx } from "@/lib/data/types";
import { addDays, toVnDate } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const today = toVnDate(new Date(DEMO_NOW));
const asOf = (userId: string, iso: string): Ctx => ({ ...ctxFor(userId), now: new Date(iso) });
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("attendance guards (Ruling 3-4, 3-5, overlap, lock)", () => {
  const base = { employeeId: "e-0005", siteId: S.s1, shiftAssignmentId: "", checkInDate: addDays(today, -1), checkInTime: "08:00", checkOutDate: addDays(today, -1), checkOutTime: "16:00", reason: "Điện thoại hết pin" };

  it("Ruling 3-4: chặn NV đã nghỉ việc, khác chi nhánh, trùng giờ; cùng chi nhánh chưa điều động được phép và gắn cờ", () => {
    const db = getDb();
    expect(recordManual(ctxFor(U.admin), { ...base, employeeId: "e-0027" })).toMatchObject({ ok: false, fieldErrors: { employeeId: expect.stringContaining("chi nhánh") } });

    const outsider = db.employees.find((e) => e.branchId === IDS.branches.hn && e.status === "active" && !db.assignments.some((a) => a.employeeId === e.id && a.siteId === S.s1 && a.endDate === null))!;
    const okOut = recordManual(ctxFor(U.managerHn), { ...base, employeeId: outsider.id, checkInDate: "2026-12-09", checkOutDate: "2026-12-09", checkInTime: "13:00", checkOutTime: "17:00" });
    if (okOut.ok) {
      const row = listAttendance(ctxFor(U.managerHn), { employeeId: outsider.id }).find((r) => r.id === okOut.data.id)!;
      expect(row.exceptions).toContain("unassigned");
    }

    expect(recordManual(ctxFor(U.managerHn), { ...base, employeeId: "e-0005", checkInDate: "2026-12-09", checkOutDate: "2026-12-09", checkInTime: "09:00", checkOutTime: "15:00" }).ok).toBe(true);
    expect(recordManual(ctxFor(U.managerHn), { ...base, employeeId: "e-0005", checkInDate: "2026-12-09", checkOutDate: "2026-12-09", checkInTime: "14:00", checkOutTime: "18:00" })).toMatchObject({
      ok: false, error: expect.stringContaining("trùng"),
    });

    outsider.status = "terminated";
    expect(recordManual(ctxFor(U.managerHn), { ...base, employeeId: outsider.id, checkInDate: "2026-12-08", checkOutDate: "2026-12-08" })).toMatchObject({
      ok: false, fieldErrors: { employeeId: expect.stringContaining("nghỉ việc") },
    });
  });

  it("Ruling 3-5: kế toán từ chối được bản Chờ duyệt lương, không từ chối bản Chờ duyệt công; không tự duyệt/từ chối của mình", () => {
    const db = getDb();
    const ta = db.attendance.find((r) => r.status === "time_approved")!;
    const pending = db.attendance.find((r) => r.status === "pending")!;
    expect(rejectRecords(ctxFor(U.accountant), [ta.id], { reason: "Không khớp bảng trực" })).toEqual({ ok: true, data: { count: 1 } });
    expect(ta.status).toBe("rejected");
    expect(rejectRecords(ctxFor(U.accountant), [pending.id], { reason: "Không khớp bảng trực" })).toMatchObject({ ok: false, error: expect.stringContaining("người duyệt công") });
    expect(() => rejectRecords(ctxFor(U.guardS1), [pending.id], { reason: "Lý do đủ dài" })).toThrow(ForbiddenError);

    const own = { ...ta, id: "att-acc-own", employeeId: "e-0099", status: "time_approved" as const };
    db.attendance.push(own);
    const accSelf = { ...ctxFor(U.accountant), user: { ...ctxFor(U.accountant).user, employeeId: "e-0099" } };
    expect(approvePay(accSelf, [own.id])).toMatchObject({ ok: false, error: expect.stringContaining("Không tự duyệt lương") });
    expect(rejectRecords(accSelf, [own.id], { reason: "Không tự từ chối" })).toMatchObject({ ok: false, error: expect.stringContaining("Không tự từ chối") });
  });

  it("editTimes không cho chuyển workDate về kỳ đã khóa; bản bị từ chối cho phép bảo vệ vào ca lại", () => {
    const db = getDb();
    const noShift = recordManual(ctxFor(U.admin), { ...base, checkInDate: "2026-12-09", checkOutDate: "2026-12-09", checkInTime: "12:00", checkOutTime: "15:00" });
    if (!noShift.ok) throw new Error("setup failed");
    expect(() => editTimes(ctxFor(U.admin), noShift.data.id, { checkInDate: "2026-11-20", checkInTime: "08:00", checkOutDate: "2026-11-20", checkOutTime: "16:00", reason: "Đẩy về tháng trước" }))
      .toThrow(PayrollLockedError);

    db.attendance = db.attendance.filter((r) => !(r.employeeId === "e-0002" && r.status === "open"));
    const first = checkIn(asOf(U.guardS1, "2026-12-13T05:45:00+07:00"));
    if (!first.ok) throw new Error("checkIn failed");
    first.data.status = "rejected";
    expect(currentShiftFor(asOf(U.guardS1, "2026-12-13T05:50:00+07:00")).canCheckIn).toBe(true);
  });
});
