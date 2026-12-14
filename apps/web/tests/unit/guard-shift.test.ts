import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { guardWeek, swapOptions } from "@/lib/data/guard-shift";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("lịch ca trên app", () => {
  it("bảo vệ chỉ thấy ca của mình ở lịch đã công bố", () => {
    const w0 = guardWeek(ctxFor(U.guardS1));
    expect(w0.weekStart).toBe("2026-12-07");
    const shifts = w0.days.flatMap((d) => d.shifts);
    expect(shifts.map((s) => s.date)).toEqual(["2026-12-08", "2026-12-10", "2026-12-13"]);
    expect(shifts.every((s) => getDb().shiftAssignments.find((a) => a.id === s.id)!.employeeId === "e-0002")).toBe(true);
    // Tuần sau của S01 còn là lịch nháp: không hiện ca nào
    const w1 = guardWeek(ctxFor(U.guardS1), "2026-12-14");
    expect(w1.days.flatMap((d) => d.shifts)).toEqual([]);
    expect(getDb().shiftAssignments.some((a) => a.employeeId === "e-0002" && a.shiftDate === "2026-12-15")).toBe(true);
  });

  it("nút nhường ca: ẩn khi ca đã có đơn hoặc đã qua giờ vào", () => {
    const shifts = guardWeek(ctxFor(U.guardS1)).days.flatMap((d) => d.shifts);
    const today = shifts.find((s) => s.date === "2026-12-10")!;
    expect(today.canSwap).toBe(false);
    const sun = shifts.find((s) => s.date === "2026-12-13")!;
    expect([sun.canSwap, sun.swapStatus, sun.swapHint]).toEqual([false, "accepted", "Đã gửi đơn nhường ca."]);
    getDb().swapRequests.find((s) => s.id === "sw-02")!.status = "cancelled";
    expect(guardWeek(ctxFor(U.guardS1)).days.flatMap((d) => d.shifts).find((s) => s.date === "2026-12-13")!.canSwap).toBe(true);
  });

  it("người nhận thấy ca được nhường đang chờ mình", () => {
    const w = guardWeek(ctxFor(U.guardS4));
    expect(w.incoming.map((s) => s.id)).toEqual(["sw-01"]);
    expect(w.incoming[0]!.canRespond).toBe(true);
  });

  it("đồng nghiệp để nhường: cùng mục tiêu, còn làm việc, trừ chính mình", () => {
    const db = getDb();
    const shift = db.shiftAssignments.find((a) => a.employeeId === "e-0002" && a.shiftDate === "2026-12-13")!;
    const { colleagues } = swapOptions(ctxFor(U.guardS1), shift.id);
    const ids = colleagues.map((c) => c.value);
    expect(ids).not.toContain("e-0002");
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(db.employees.find((e) => e.id === id)!.status).toBe("active");
      expect(db.assignments.some((a) => a.employeeId === id && a.siteId === "s-01" && a.endDate === null)).toBe(true);
    }
    const other = db.shiftAssignments.find((a) => a.employeeId !== "e-0002")!;
    expect(() => swapOptions(ctxFor(U.guardS1), other.id)).toThrow(NotFoundError);
    expect(() => guardWeek(ctxFor(U.accountant))).toThrow(ForbiddenError);
  });
});
