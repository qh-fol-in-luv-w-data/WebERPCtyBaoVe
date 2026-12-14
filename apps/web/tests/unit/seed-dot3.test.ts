import { beforeEach, describe, expect, it } from "vitest";
import { splitMinutes } from "@/lib/domain/attendance";
import { contractPhase } from "@/lib/domain/contract";
import { canPublish, rosterIssues } from "@/lib/domain/shift";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { payrollInputHash } from "@/lib/mock/payroll-input";
import { rosterCheckInput } from "@/lib/mock/roster-check";
import { calcPayslips, seedDot3 } from "@/lib/mock/seed-dot3";
import { createSeedData } from "@/lib/mock/seed";
import type { Db } from "@/lib/mock/store";

const now = new Date(DEMO_NOW);
const today = toVnDate(now);
const w1 = addDays(weekStartOf(today), 7);
let db: Db;
beforeEach(() => { db = createSeedData({ now }); });

describe("seed Đợt 3", () => {
  it("lịch: 8 tuần × 5 mục tiêu; chỉ lịch S01 tuần sau là nháp", () => {
    expect(db.rosters).toHaveLength(40);
    expect(db.rosters.filter((r) => r.status === "draft").map((r) => [r.siteId, r.weekStart])).toEqual([[IDS.sites.s1, w1]]);
  });

  it("(P3) lịch nháp S01 có lỗi nghỉ giữa ca và cảnh báo thiếu người; bỏ ca gây lỗi thì công bố được", () => {
    const issues = rosterIssues(rosterCheckInput(db, IDS.sites.s1, w1));
    expect(issues.filter((i) => i.severity === "error").map((i) => i.code)).toEqual(["rest"]);
    expect(issues.some((i) => i.code === "understaffed" && i.date === addDays(w1, 6))).toBe(true);
    const bad = issues.find((i) => i.code === "rest")!;
    const tue = bad.shiftIds.map((id) => db.shiftAssignments.find((a) => a.id === id)!).find((a) => a.shiftDate === addDays(w1, 1))!;
    expect(canPublish(rosterIssues(rosterCheckInput(db, IDS.sites.s1, w1, { removeIds: [tue.id] })))).toBe(true);
  });

  it("mọi lịch đã công bố không có lỗi; cảnh báo duy nhất là ngày có ca vắng chưa thay", () => {
    const absent = db.shiftAssignments.find((a) => a.status === "absent")!;
    for (const r of db.rosters.filter((x) => x.status === "published")) {
      const issues = rosterIssues(rosterCheckInput(db, r.siteId, r.weekStart));
      const expected = r.id === absent.rosterId ? [{ code: "understaffed", date: absent.shiftDate }] : [];
      expect(issues.map((i) => ({ code: i.code, date: i.date })), `${r.siteId} ${r.weekStart}`).toEqual(expected);
    }
  });

  it("(P5, P7) đơn nhường ca hợp lệ nếu được duyệt; ca thay không làm phát sinh lỗi", () => {
    for (const s of db.swapRequests) {
      const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
      const moved = { ...a, id: "thu", employeeId: s.toEmployeeId };
      const issues = rosterIssues(rosterCheckInput(db, a.siteId, weekStartOf(a.shiftDate), { removeIds: [a.id], add: [{ id: "thu", employeeId: moved.employeeId, siteId: a.siteId, shiftDate: a.shiftDate, templateId: a.shiftTemplateId, start: new Date(a.plannedStart), end: new Date(a.plannedEnd), breakMinutes: 0 }] }));
      expect(canPublish(issues), s.id).toBe(true);
    }
    expect(db.swapRequests.map((s) => s.status)).toEqual(["pending", "accepted"]);
    expect(db.swapRequests[0]!.toEmployeeId).toBe(db.users.find((u) => u.id === IDS.users.guardS4)!.employeeId);
  });

  it("(P6, P8) một ca vắng đã thay, một ca vắng quá 24 giờ chưa thay", () => {
    const replaced = db.shiftAssignments.filter((a) => a.status === "replaced");
    expect(replaced).toHaveLength(1);
    expect(db.shiftAssignments.find((a) => a.replacesAssignmentId === replaced[0]!.id)?.source).toBe("replacement");
    const absent = db.shiftAssignments.filter((a) => a.status === "absent");
    expect(absent).toHaveLength(1);
    expect(now.getTime() - Date.parse(absent[0]!.absentAt!)).toBe(30 * 3_600_000);
  });

  it("(C1) phút công khớp splitMinutes; có đủ trạng thái; một bản chấm hộ; baove.s01 đang trong ca", () => {
    const holidays = new Set(db.holidays.map((h) => h.date));
    for (const r of db.attendance.filter((x) => x.checkOutAt)) {
      const a = db.shiftAssignments.find((x) => x.id === r.shiftAssignmentId)!;
      const s = splitMinutes({ checkIn: new Date(r.checkInAt), checkOut: new Date(r.checkOutAt!), plannedStart: new Date(a.plannedStart), plannedEnd: new Date(a.plannedEnd), breakMinutes: a.breakMinutes, holidays });
      expect(r.minutes).toEqual(s.minutes);
    }
    const statuses = new Set(db.attendance.map((r) => r.status));
    for (const s of ["open", "pending", "time_approved", "pay_approved"] as const) expect(statuses.has(s), s).toBe(true);
    expect(db.attendance.filter((r) => r.method === "commander")).toHaveLength(1);
    const guard = db.users.find((u) => u.id === IDS.users.guardS1)!.employeeId;
    expect(db.attendance.filter((r) => r.status === "open").map((r) => r.employeeId)).toContain(guard);
  });

  it("(L8) kỳ trước đã khóa, kỳ này mở; phiếu và dấu vân tay khớp khi tính lại", () => {
    const [prev, cur] = db.payrollPeriods;
    expect(prev!.status).toBe("locked");
    expect(cur!.status).toBe("open");
    expect(prev!.inputHash).toBe(payrollInputHash(db, prev!));
    expect(calcPayslips(db, prev!.id, prev!.calculatedAt!)).toEqual(db.payslips);
    expect(db.payslips.length).toBeGreaterThan(20);
  });

  it("(H3, Q24) đúng một HĐ lao động và một HĐ dịch vụ sắp hết hạn; không HĐ nào đã hết hạn", () => {
    const labor = db.laborContracts.filter((c) => c.status === "active").map((c) => contractPhase({ ...c, status: "active" }, today));
    expect(labor.filter((p) => p === "expiring")).toHaveLength(1);
    expect(labor).not.toContain("expired");
    const service = db.serviceContracts.map((c) => contractPhase(c, today));
    expect(service.filter((p) => p === "expiring")).toHaveLength(1);
    expect(service).toContain("draft");
  });

  it("văn bản sinh từ mẫu không còn chỗ trống; tạo hai lần cho kết quả giống hệt", () => {
    for (const d of db.contractDocuments.filter((x) => x.source === "generated")) expect(d.contentMarkdown).not.toContain("{{");
    const again = createSeedData({ now });
    const pick = (x: Db) => JSON.stringify([x.rosters, x.shiftAssignments, x.attendance, x.payslips, x.serviceContracts, x.contractDocuments, x.laborContracts]);
    expect(pick(again)).toBe(pick(db));
    expect(typeof seedDot3).toBe("function");
  });
});
