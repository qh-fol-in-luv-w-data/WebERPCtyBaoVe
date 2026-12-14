import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { assignReplacement, checkFor, copyPreviousWeek, getRosterWeek, listRosterWeeks, markAbsent, openAbsences, publishRoster, removeAssignment, replacementCandidates, saveAssignment } from "@/lib/data/rosters";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const today = toVnDate(new Date(DEMO_NOW));
const w0 = weekStartOf(today), w1 = addDays(w0, 7), w2 = addDays(w0, 14);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("rosters (P1) phạm vi", () => {
  it("quản lý HN chỉ thấy mục tiêu HN; bảo vệ không xem được", () => {
    expect(listRosterWeeks(ctxFor(U.managerHn), w0).map((r) => r.siteId)).toEqual([S.s1, S.s2, S.s3]);
    expect(() => listRosterWeeks(ctxFor(U.guardS1), w0)).toThrow(ForbiddenError);
    expect(() => getRosterWeek(ctxFor(U.managerHn), S.s4, w0)).toThrow(ForbiddenError);
  });
  it("bảng tuần sau: S01 nháp có lỗi, mục tiêu khác đã công bố", () => {
    const rows = listRosterWeeks(ctxFor(U.admin), w1);
    expect(rows.find((r) => r.siteId === S.s1)).toMatchObject({ status: "draft", errors: 1 });
    expect(rows.filter((r) => r.siteId !== S.s1).every((r) => r.status === "published" && r.errors === 0)).toBe(true);
  });
});

describe("rosters (P2) lịch đã công bố", () => {
  it("không xếp thêm ca vào lịch đã công bố", () => {
    const res = saveAssignment(ctxFor(U.managerHn), S.s1, { employeeId: "e-0005", shiftTemplateId: DOT3.shiftTemplates.s, shiftDate: addDays(today, 1), note: "" });
    expect(res).toEqual({ ok: false, error: "Lịch đã công bố. Đánh vắng và chọn người thay." });
  });
});

describe("rosters (P3) công bố", () => {
  it("bị chặn bởi lỗi nghỉ giữa ca; sửa xong còn cảnh báo phải xác nhận", () => {
    const ctx = ctxFor(U.managerHn);
    const detail = getRosterWeek(ctx, S.s1, w1);
    const rosterId = detail.roster!.id;
    expect(publishRoster(ctx, rosterId, { acceptWarnings: true })).toMatchObject({ ok: false, error: "Còn 1 lỗi phải sửa trước khi công bố." });
    const rest = detail.issues.find((i) => i.code === "rest")!;
    const tue = rest.shiftIds.map((id) => detail.assignments.find((a) => a.id === id)!).find((a) => a.shiftDate === addDays(w1, 1))!;
    expect(removeAssignment(ctx, tue.id).ok).toBe(true);
    expect(publishRoster(ctx, rosterId, { acceptWarnings: false })).toMatchObject({ ok: false, error: expect.stringContaining("cảnh báo") });
    expect(publishRoster(ctx, rosterId, { acceptWarnings: true }).ok).toBe(true);
    expect(getDb().audit.filter((a) => a.action === "roster.publish" && a.entityId === rosterId)).toHaveLength(1);
    expect(listRosterWeeks(ctx, w1).find((r) => r.siteId === S.s1)!.status).toBe("published");
  });

  it("xếp một người đang trực S02 vào S01 cùng giờ: lỗi trùng hiện ở cả hai lịch", () => {
    const db = getDb();
    const other = db.shiftAssignments.find((a) => a.siteId === S.s2 && a.shiftDate === addDays(w1, 2) && a.status === "planned")!;
    const res = saveAssignment(ctxFor(U.managerHn), S.s1, { employeeId: other.employeeId, shiftTemplateId: other.shiftTemplateId, shiftDate: other.shiftDate, note: "" });
    expect(res.ok).toBe(true);
    for (const site of [S.s1, S.s2]) expect(checkFor(db, site, w1).some((i) => i.code === "overlap" && i.employeeId === other.employeeId), site).toBe(true);
  });
});

describe("rosters (P4) sao chép tuần trước", () => {
  it("chép đủ ca vào tuần trống, bỏ người đã nghỉ việc; tuần đã có ca thì báo lỗi", () => {
    const db = getDb();
    const ctx = ctxFor(U.managerHn);
    const prev = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.shiftDate >= w1 && a.shiftDate < w2 && a.status !== "replaced");
    const leaver = prev[0]!.employeeId;
    db.employees.find((e) => e.id === leaver)!.status = "terminated";
    const skipped = prev.filter((a) => a.employeeId === leaver).length;
    const res = copyPreviousWeek(ctx, S.s2, w2);
    expect(res).toEqual({ ok: true, data: { copied: prev.length - skipped, skipped } });
    const copied = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.shiftDate >= w2);
    expect(copied.every((a) => a.source === "copied" && a.employeeId !== leaver)).toBe(true);
    expect(copyPreviousWeek(ctx, S.s2, w2)).toMatchObject({ ok: false, error: "Tuần này đã có ca. Chỉ sao chép vào tuần trống." });
  });
});

describe("rosters (P7) thay người", () => {
  const absentId = () => getDb().shiftAssignments.find((a) => a.siteId === S.s3 && a.status === "absent")!.id;

  it("ứng viên không vướng lỗi, người cùng mục tiêu đứng trước", () => {
    const list = replacementCandidates(ctxFor(U.managerHn), absentId());
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((c) => c.blocking.length === 0)).toBe(true);
    const firstOutsider = list.findIndex((c) => !c.member);
    if (firstOutsider >= 0) expect(list.slice(firstOutsider).every((c) => !c.member)).toBe(true);
    expect(list[0]!.member).toBe(true);
  });

  it("chọn người thay: ca cũ thành 'đã thay', ca mới trỏ về ca cũ, một dòng nhật ký", () => {
    const ctx = ctxFor(U.managerHn);
    const id = absentId();
    const pick = replacementCandidates(ctx, id)[0]!;
    const res = assignReplacement(ctx, id, pick.employeeId);
    expect(res.ok).toBe(true);
    const db = getDb();
    expect(db.shiftAssignments.find((a) => a.id === id)).toMatchObject({ status: "replaced" });
    expect(res.ok && res.data).toMatchObject({ source: "replacement", replacesAssignmentId: id, employeeId: pick.employeeId, status: "planned" });
    expect(db.audit.filter((a) => a.action === "shift.replace" && a.entityId === id)).toHaveLength(1);
    expect(assignReplacement(ctx, id, pick.employeeId).ok).toBe(false);
  });

  it("đánh vắng cần lý do; ca đã vắng không đánh lại", () => {
    const db = getDb();
    const ctx = ctxFor(U.commanderS1);
    const a = db.shiftAssignments.find((x) => x.siteId === S.s1 && x.status === "planned" && x.shiftDate === addDays(today, 2))!;
    expect(markAbsent(ctx, a.id, "ốm")).toMatchObject({ ok: false, fieldErrors: { note: expect.any(String) } });
    expect(markAbsent(ctx, a.id, "Báo ốm qua điện thoại").ok).toBe(true);
    expect(markAbsent(ctx, a.id, "Báo ốm qua điện thoại").ok).toBe(false);
  });
});

describe("rosters (P8) ca vắng chưa thay", () => {
  it("ca vắng S03 quá 24 giờ chưa có người thay", () => {
    const list = openAbsences(ctxFor(U.managerHn));
    expect(list.map((x) => [x.assignment.siteId, x.overdue])).toEqual([[S.s3, true]]);
    expect(openAbsences(ctxFor(U.commanderS1))).toEqual([]);
  });
});
