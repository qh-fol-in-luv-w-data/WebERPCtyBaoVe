import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import { assignReplacement, checkFor, copyPreviousWeek, deleteStaffing, endStaffing, getRosterWeek, markAbsent, replacementCandidates, saveStaffing } from "@/lib/data/rosters";
import { decideLeave, decideSwap, listLeaveRequests, listSwapRequests } from "@/lib/data/shift-requests";
import type { Ctx } from "@/lib/data/types";
import { addDays, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { AttendanceRecord, AttendanceStatus, ShiftAssignment } from "@/lib/domain/types";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const now = new Date(DEMO_NOW);
const today = toVnDate(now);
const w0 = weekStartOf(today), w1 = addDays(w0, 7), w2 = addDays(w0, 14);
const approve = { decision: "approve", note: "" };
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

/** Bản chấm công gắn với một ca, ở trạng thái cho trước */
function attend(a: ShiftAssignment, status: AttendanceStatus): AttendanceRecord {
  const r: AttendanceRecord = {
    id: `att-${a.id}`, employeeId: a.employeeId, siteId: a.siteId, shiftAssignmentId: a.id, workDate: a.shiftDate, checkInAt: a.plannedStart, checkOutAt: null,
    method: "app", methodNote: "", recordedBy: U.admin, minutes: { regular: 0, night: 0, overtime: 0, holiday: 0 }, lateMinutes: 0, earlyLeaveMinutes: 0, status,
    timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null, rejectReason: "", returnNote: "",
  };
  getDb().attendance.push(r);
  return r;
}
const shiftOfSwap = (id: string) => { const db = getDb(); const s = db.swapRequests.find((x) => x.id === id)!; return db.shiftAssignments.find((a) => a.id === s.fromAssignmentId)!; };
const openToday = () => getDb().shiftAssignments.find((a) => a.siteId === S.s1 && a.employeeId === "e-0002" && a.shiftDate === today)!;

describe("I1: ca đã chấm công không chuyển cho người khác", () => {
  it("duyệt nhường ca: ca đã có bản chấm công thì từ chối; bản bị từ chối thì không tính", () => {
    const a = shiftOfSwap("sw-02"), from = a.employeeId;
    const r = attend(a, "pending");
    expect(decideSwap(ctxFor(U.commanderS1), "sw-02", approve)).toEqual({ ok: false, error: "Ca đã có bản chấm công, không đổi người được." });
    expect(a.employeeId).toBe(from);
    r.status = "rejected";
    expect(decideSwap(ctxFor(U.commanderS1), "sw-02", approve).ok).toBe(true);
  });

  it("duyệt nhường ca: ca đã bắt đầu hoặc thuộc kỳ đã khóa thì không duyệt; vẫn từ chối đơn được", () => {
    const a = shiftOfSwap("sw-02");
    const started: Ctx = { ...ctxFor(U.commanderS1), now: new Date(a.plannedStart) };
    expect(decideSwap(started, "sw-02", approve)).toEqual({ ok: false, error: "Ca đã bắt đầu, không đổi người được." });
    const p = getDb().payrollPeriods.find((x) => x.code === "2026-12")!;
    p.status = "locked";
    expect(() => decideSwap(ctxFor(U.commanderS1), "sw-02", approve)).toThrow(PayrollLockedError);
    p.status = "open";
    expect(decideSwap(started, "sw-02", { decision: "reject", note: "Ca đã bắt đầu" }).ok).toBe(true);
  });

  it("đánh vắng: người trực đã vào ca thì từ chối", () => {
    const a = openToday();
    expect(getDb().attendance.some((r) => r.shiftAssignmentId === a.id && r.status === "open")).toBe(true);
    expect(markAbsent(ctxFor(U.managerHn), a.id, "Không thấy ở vị trí")).toEqual({ ok: false, error: "Ca đã có bản chấm công. Từ chối bản đó ở Chấm công trước khi đánh vắng." });
    expect(a.status).toBe("planned");
  });

  it("duyệt đơn nghỉ: ca đã chấm công giữ nguyên, chỉ ca còn lại thành vắng", () => {
    const db = getDb(), worked = openToday();
    const rest = db.shiftAssignments.filter((a) => a.employeeId === "e-0002" && a.status === "planned" && a.shiftDate > today && a.shiftDate <= addDays(w0, 6));
    expect(rest.length).toBeGreaterThan(0);
    db.leaveRequests.push({ id: "lr-i1", employeeId: "e-0002", leaveType: "sick", startDate: today, endDate: addDays(w0, 6), reason: "Ốm", status: "pending", createdAt: toIsoVn(now), decidedBy: null, decidedAt: null, decisionNote: "" });
    expect(listLeaveRequests(ctxFor(U.managerHn)).find((l) => l.id === "lr-i1")!.affectedShifts).toBe(rest.length);
    expect(decideLeave(ctxFor(U.managerHn), "lr-i1", approve)).toEqual({ ok: true, data: { absent: rest.length, kept: 1 } });
    expect(worked.status).toBe("planned");
    expect(rest.every((a) => a.status === "absent")).toBe(true);
    expect(db.audit.at(-1)!.summary).toContain("1 ca đã chấm công giữ nguyên");
  });
});

describe("I4: không tự duyệt đơn nhường ca của mình", () => {
  it.each(["requesterId", "toEmployeeId"] as const)("chỉ huy là %s: không có nút duyệt, duyệt hay từ chối đều bị chặn", (side) => {
    const s = getDb().swapRequests.find((x) => x.id === "sw-02")!;
    s[side] = "e-0001";
    const ctx = ctxFor(U.commanderS1);
    expect(ctx.user.employeeId).toBe("e-0001");
    expect(listSwapRequests(ctx).find((x) => x.id === "sw-02")!.canDecide).toBe(false);
    expect(decideSwap(ctx, "sw-02", approve)).toEqual({ ok: false, error: "Không tự duyệt đơn nhường ca của mình." });
    expect(decideSwap(ctx, "sw-02", { decision: "reject", note: "Không đồng ý" })).toMatchObject({ ok: false });
    expect(s.status).toBe("accepted");
  });
});

describe("Quyền đánh vắng và chọn người thay (spec mục 4: shift.manage)", () => {
  it("chỉ huy có shift.approve nhưng không có shift.manage: bị chặn cả ba thao tác", () => {
    const a = getDb().shiftAssignments.find((x) => x.siteId === S.s1 && x.status === "planned" && x.shiftDate === addDays(today, 2))!;
    const ctx = ctxFor(U.commanderS1);
    expect(() => markAbsent(ctx, a.id, "Báo ốm qua điện thoại")).toThrow(ForbiddenError);
    expect(markAbsent(ctxFor(U.managerHn), a.id, "Báo ốm qua điện thoại").ok).toBe(true);
    expect(() => replacementCandidates(ctx, a.id)).toThrow(ForbiddenError);
    expect(() => assignReplacement(ctx, a.id, "e-0005")).toThrow(ForbiddenError);
  });
});

describe("M1: sao chép tuần trước", () => {
  it("tuần trước còn nháp thì không chép và không hiện số ca chép được", () => {
    const db = getDb();
    expect(db.rosters.find((r) => r.siteId === S.s1 && r.weekStart === w1)!.status).toBe("draft");
    expect(getRosterWeek(ctxFor(U.managerHn), S.s1, w2).previousWeekShifts).toBe(0);
    expect(copyPreviousWeek(ctxFor(U.managerHn), S.s1, w2)).toEqual({ ok: false, error: "Tuần trước chưa có lịch đã công bố để sao chép." });
    expect(db.rosters.some((r) => r.siteId === S.s1 && r.weekStart === w2)).toBe(false);
  });

  it("chép vào tuần đang chạy: không xếp ca vào ngày đã qua", () => {
    const db = getDb();
    const cur = db.rosters.find((r) => r.siteId === S.s2 && r.weekStart === w0)!;
    db.rosters = db.rosters.filter((r) => r !== cur);
    db.shiftAssignments = db.shiftAssignments.filter((a) => a.rosterId !== cur.id);
    const shown = getRosterWeek(ctxFor(U.managerHn), S.s2, w0).previousWeekShifts;
    const res = copyPreviousWeek(ctxFor(U.managerHn), S.s2, w0);
    const made = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.shiftDate >= w0 && a.shiftDate < w1);
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((a) => a.shiftDate >= today)).toBe(true);
    expect(res).toMatchObject({ ok: true, data: { copied: made.length } });
    expect(shown).toBe(made.length);
  });
});

describe("M2: kết thúc hoặc xóa định biên", () => {
  const rule = () => getDb().staffing.find((r) => r.siteId === S.s2 && r.shiftTemplateId === DOT3.shiftTemplates.n12)!;

  it("kết thúc: từ ngày sau đó không còn báo thiếu người; ngày kết thúc không ở quá khứ", () => {
    const ctx = ctxFor(U.managerHn), r = rule();
    const before = getDb().shiftAssignments.filter((a) => a.siteId === S.s2 && a.shiftDate >= w1 && a.shiftDate < w2 && a.shiftTemplateId === r.shiftTemplateId);
    getDb().shiftAssignments = getDb().shiftAssignments.filter((a) => !before.includes(a));
    const missing = () => checkFor(getDb(), S.s2, w1).filter((i) => i.code === "understaffed").map((i) => i.date);
    expect(missing()).toHaveLength(7);
    expect(endStaffing(ctx, r.id, { effectiveTo: addDays(today, -1) })).toMatchObject({ ok: false, fieldErrors: { effectiveTo: expect.any(String) } });
    expect(endStaffing(ctx, r.id, { effectiveTo: addDays(w1, 1) }).ok).toBe(true);
    expect(missing()).toEqual([w1, addDays(w1, 1)]);
    expect(getRosterWeek(ctx, S.s2, w1).gaps.map((g) => g.date)).toEqual([w1, addDays(w1, 1)]);
    expect(getDb().audit.at(-1)).toMatchObject({ action: "staffing.end", before: { effectiveTo: null }, after: { effectiveTo: addDays(w1, 1) } });
  });

  it("xóa: chỉ định biên chưa áp dụng ngày nào đã qua; ngoài phạm vi và thiếu quyền bị chặn", () => {
    const ctx = ctxFor(U.managerHn);
    expect(deleteStaffing(ctx, rule().id)).toEqual({ ok: false, error: "Định biên đã áp dụng. Đặt ngày kết thúc thay vì xóa." });
    expect(saveStaffing(ctx, S.s2, { shiftTemplateId: DOT3.shiftTemplates.s, daysOfWeek: [1], headcount: "2", effectiveFrom: today, effectiveTo: "" }).ok).toBe(true);
    const added = getDb().staffing.at(-1)!;
    expect(() => deleteStaffing(ctxFor(U.commanderS1), added.id)).toThrow(ForbiddenError);
    expect(deleteStaffing(ctx, added.id).ok).toBe(true);
    expect(getDb().staffing.some((r) => r.id === added.id)).toBe(false);
    expect(getDb().audit.at(-1)).toMatchObject({ action: "staffing.delete", after: null });
    const hcm = getDb().staffing.find((r) => r.siteId === S.s4)!;
    expect(() => endStaffing(ctx, hcm.id, { effectiveTo: addDays(today, 5) })).toThrow(ForbiddenError);
  });
});

describe("M3: kiểm giờ nghỉ qua ranh giới tuần khi thay người và nhường ca", () => {
  const sunday = addDays(w0, 6);
  /** Người nhận có tuần sau kín: 28 giờ nghỉ duy nhất nằm ở đầu tuần. Thêm ca đêm Chủ nhật (tới 06:00 thứ Hai) thì còn 22 giờ. */
  function packNextWeek(employeeId: string, siteId: string) {
    const db = getDb();
    db.shiftAssignments = db.shiftAssignments.filter((a) => a.employeeId !== employeeId);
    const rosterId = db.rosters.find((r) => r.siteId === siteId && r.weekStart === w1)!.id;
    for (let d = 1; d < 7; d++) {
      const date = addDays(w1, d);
      db.shiftAssignments.push({ id: `pack-${d}`, rosterId, siteId, employeeId, shiftTemplateId: DOT3.shiftTemplates.s, shiftDate: date, plannedStart: `${date}T04:00:00+07:00`, plannedEnd: `${date}T12:00:00+07:00`,
        breakMinutes: 0, source: "manual", status: "planned", replacesAssignmentId: null, absentAt: null, replacedAt: null, note: "" });
    }
    expect(checkFor(db, siteId, w1).filter((i) => i.employeeId === employeeId && i.severity === "error")).toEqual([]);
  }
  const sundayNight = () => getDb().shiftAssignments.find((a) => a.siteId === S.s2 && a.shiftDate === sunday && a.shiftTemplateId === DOT3.shiftTemplates.d12 && a.status === "planned")!;

  it.each([S.s2, S.s3])("thay ca đêm Chủ nhật: người mất 24 giờ nghỉ của tuần sau (ca ở %s) không nằm trong danh sách", (site) => {
    const ctx = ctxFor(U.managerHn), night = sundayNight();
    expect(markAbsent(ctx, night.id, "Báo ốm qua điện thoại").ok).toBe(true);
    const pick = replacementCandidates(ctx, night.id)[0]!.employeeId;
    packNextWeek(pick, site);
    expect(replacementCandidates(ctx, night.id).map((c) => c.employeeId)).not.toContain(pick);
    expect(assignReplacement(ctx, night.id, pick).ok).toBe(false);
  });

  it("nhường ca đêm Chủ nhật: không duyệt được khi người nhận mất 24 giờ nghỉ của tuần sau", () => {
    const db = getDb(), night = sundayNight();
    const to = db.assignments.find((a) => a.siteId === S.s2 && a.endDate === null && a.assignmentRole === "guard" && a.employeeId !== night.employeeId
      && db.qualifications.some((q) => q.employeeId === a.employeeId && q.qualType === "security_guard_cert" && (q.expiryDate ?? "9999") > w2))!.employeeId;
    packNextWeek(to, S.s2);
    db.swapRequests.push({ id: "sw-m3", fromAssignmentId: night.id, requesterId: night.employeeId, toEmployeeId: to, reason: "Việc riêng", status: "accepted", createdAt: toIsoVn(now), acceptedAt: toIsoVn(now), decidedBy: null, decidedAt: null, decisionNote: "" });
    expect(decideSwap(ctxFor(U.managerHn), "sw-m3", approve)).toMatchObject({ ok: false, error: expect.stringContaining("24 giờ nghỉ liền") });
  });
});
