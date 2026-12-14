import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { decideLeave, decideSwap, listLeaveRequests, listSwapRequests, myShifts, requestLeave, requestSwap, respondSwap } from "@/lib/data/shift-requests";
import { addDays, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const now = new Date(DEMO_NOW);
const today = toVnDate(now);
const w0 = weekStartOf(today), w1 = addDays(w0, 7);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

function pendingLeave(employeeId: string, from: string, to: string) {
  const l = { id: `lr-t-${employeeId}`, employeeId, leaveType: "personal" as const, startDate: from, endDate: to, reason: "Việc gia đình gấp", status: "pending" as const, createdAt: toIsoVn(now), decidedBy: null, decidedAt: null, decisionNote: "" };
  getDb().leaveRequests.push(l);
  return l.id;
}

describe("shift-requests (P6) đơn nghỉ", () => {
  it("không xin nghỉ ngày đã qua", () => {
    const res = requestLeave(ctxFor(U.guardS1), { leaveType: "annual", startDate: addDays(today, -1), endDate: today, reason: "Về quê có việc" });
    expect(res).toMatchObject({ ok: false, fieldErrors: { startDate: "Không xin nghỉ cho ngày đã qua" } });
    expect(requestLeave(ctxFor(U.guardS1), { leaveType: "annual", startDate: addDays(today, 20), endDate: addDays(today, 21), reason: "Về quê có việc" }).ok).toBe(true);
  });

  it("duyệt: mọi ca đã công bố trong khoảng thành vắng với giờ đánh vắng là bây giờ; từ chối phải ghi lý do", () => {
    const db = getDb();
    const a = db.shiftAssignments.find((x) => x.siteId === S.s2 && x.status === "planned" && x.shiftDate === addDays(today, 2))!;
    const id = pendingLeave(a.employeeId, addDays(today, 1), addDays(today, 3));
    const ctx = ctxFor(U.managerHn);
    const affected = db.shiftAssignments.filter((x) => x.employeeId === a.employeeId && x.status === "planned" && x.shiftDate >= addDays(today, 1) && x.shiftDate <= addDays(today, 3));
    expect(decideLeave(ctx, id, { decision: "reject", note: "" })).toMatchObject({ ok: false, fieldErrors: { note: expect.any(String) } });
    expect(decideLeave(ctx, id, { decision: "approve", note: "" })).toEqual({ ok: true, data: { absent: affected.length } });
    expect(affected.every((x) => x.status === "absent" && x.absentAt === toIsoVn(now))).toBe(true);
    expect(listLeaveRequests(ctx, { status: "approved" }).some((l) => l.id === id)).toBe(true);
  });

  it("chỉ huy S01 không duyệt được đơn của người S04", () => {
    const id = pendingLeave("e-0027", addDays(today, 3), addDays(today, 3));
    expect(() => decideLeave(ctxFor(U.commanderS1), id, { decision: "approve", note: "" })).toThrow(ForbiddenError);
    expect(listLeaveRequests(ctxFor(U.commanderS1)).some((l) => l.id === id)).toBe(false);
  });

  it("bảo vệ chỉ thấy đơn của mình", () => {
    expect(listLeaveRequests(ctxFor(U.guardS1)).every((l) => l.employeeId === "e-0002")).toBe(true);
  });
});

describe("shift-requests (P5) nhường ca", () => {
  it("ca còn dưới 12 giờ thì không nhường được", () => {
    const db = getDb();
    db.swapRequests.find((s) => s.id === "sw-02")!.status = "cancelled";
    const a = db.shiftAssignments.filter((x) => x.employeeId === "e-0002" && x.status === "planned" && Date.parse(x.plannedStart) > now.getTime())
      .filter((x) => db.rosters.find((r) => r.id === x.rosterId)!.status === "published" && !db.swapRequests.some((s) => s.fromAssignmentId === x.id && s.status !== "cancelled"))
      .sort((p, q) => p.plannedStart.localeCompare(q.plannedStart))[0]!;
    const late = { ...ctxFor(U.guardS1), now: new Date(Date.parse(a.plannedStart) - 11 * 3_600_000) };
    expect(requestSwap(late, { fromAssignmentId: a.id, toEmployeeId: "e-0005", reason: "Có việc gia đình" })).toMatchObject({ ok: false, error: expect.stringContaining("12 giờ") });
    const early = { ...ctxFor(U.guardS1), now: new Date(Date.parse(a.plannedStart) - 13 * 3_600_000) };
    expect(requestSwap(early, { fromAssignmentId: a.id, toEmployeeId: "e-0005", reason: "Có việc gia đình" }).ok).toBe(true);
    expect(requestSwap(early, { fromAssignmentId: a.id, toEmployeeId: "e-0023", reason: "Có việc gia đình" })).toMatchObject({ ok: false });
  });

  it("người nhận đồng ý; duyệt khi người nhận có ca trùng thì báo lỗi lịch; hợp lệ thì đổi người trực", () => {
    const db = getDb();
    const sw = db.swapRequests.find((s) => s.id === "sw-01")!;
    const shift = db.shiftAssignments.find((a) => a.id === sw.fromAssignmentId)!;
    expect(decideSwap(ctxFor(U.admin), sw.id, { decision: "approve", note: "" })).toMatchObject({ ok: false, error: "Người nhận chưa đồng ý nhận ca." });
    expect(respondSwap(ctxFor(U.guardS4), sw.id, true).ok).toBe(true);
    expect(sw.status).toBe("accepted");
    const clash = { ...shift, id: "sa-clash", siteId: S.s5, employeeId: sw.toEmployeeId, rosterId: db.rosters.find((r) => r.siteId === S.s5 && r.weekStart === weekStartOf(shift.shiftDate))!.id };
    db.shiftAssignments.push(clash);
    expect(decideSwap(ctxFor(U.admin), sw.id, { decision: "approve", note: "" })).toMatchObject({ ok: false, error: expect.stringContaining("trùng giờ") });
    db.shiftAssignments.splice(db.shiftAssignments.indexOf(clash), 1);
    expect(decideSwap(ctxFor(U.admin), sw.id, { decision: "approve", note: "" }).ok).toBe(true);
    expect(shift).toMatchObject({ employeeId: sw.toEmployeeId, source: "swap" });
  });

  it("chỉ huy S01 duyệt đơn đã được nhận ở S01; danh sách hiện nút duyệt", () => {
    const ctx = ctxFor(U.commanderS1);
    expect(listSwapRequests(ctx).find((s) => s.id === "sw-02")!.canDecide).toBe(true);
    expect(decideSwap(ctx, "sw-02", { decision: "approve", note: "" }).ok).toBe(true);
    expect(() => decideSwap(ctx, "sw-01", { decision: "approve", note: "" })).toThrow(ForbiddenError);
  });
});

describe("shift-requests ca của tôi", () => {
  it("chỉ ca của mình và chỉ lịch đã công bố", () => {
    const db = getDb();
    const mine = myShifts(ctxFor(U.guardS1), w1);
    expect(mine.every((a) => a.employeeId === "e-0002")).toBe(true);
    expect(mine).toHaveLength(0); // lịch S01 tuần sau còn nháp
    expect(db.shiftAssignments.some((a) => a.employeeId === "e-0002" && a.shiftDate >= w1)).toBe(true);
    expect(myShifts(ctxFor(U.guardS1), w0).length).toBeGreaterThan(0);
    expect(() => myShifts(ctxFor(U.managerHn), w0)).toThrow(ForbiddenError);
  });
});
