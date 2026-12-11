import { beforeEach, describe, expect, it } from "vitest";
import { approveDailyReport, dailyReportDataFor, getDailyReport, listDailyReports } from "@/lib/data/reports";
import { submitPatrol } from "@/lib/data/submissions";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

// Review cuối I1: báo cáo đã duyệt/đã gửi KH không được đổi số liệu sau duyệt.
const Y = "2026-12-09";
const JPEG_HEAD = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const photo = (seed: string) => ({ dataUrl: `data:image/jpeg;base64,${Buffer.concat([JPEG_HEAD, Buffer.from(`lock-${seed}`)]).toString("base64")}`, aHash: "0123456789abcdef" });
const allSafe = () => getDb().checklists[0]!.items.map((it) => ({ itemId: it.id, result: "safe" as const }));
const reportOf = (siteId: string, date = Y) => getDb().dailyReports.find((r) => r.siteId === siteId && r.reportDate === date)!;
/** Các ô của mục tiêu trong ngày chưa có bài nộp (bị tính bỏ sót) */
const missedSlots = (siteId: string, date = Y) => {
  const db = getDb();
  const done = new Set(db.submissions.map((s) => s.slotId));
  return db.slots.filter((s) => s.siteId === siteId && s.slotDate === date && !done.has(s.id));
};
const inWindow = (opensAt: string) => new Date(Date.parse(opensAt) + 5 * 60_000).toISOString().replace("Z", "+00:00");
const body = (slotId: string, opensAt: string, seed: string) => ({ clientId: `lock-${seed}-0001`, slotId, capturedAt: inWindow(opensAt), photos: [photo(seed)], answers: allSafe() });

describe("I1 – khóa báo cáo đã duyệt", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("gửi lùi giờ vào ô của báo cáo đã duyệt → 409 REPORT_LOCKED, không ghi bản ghi, % KH không đổi", () => {
    expect(reportOf(IDS.sites.s1).status).toBe("approved");
    const ctx = ctxFor(IDS.users.guardS1);
    const before = getDailyReport(ctxFor(IDS.users.managerHn), reportOf(IDS.sites.s1).id).data.board.summary.compliancePct;
    const slots = missedSlots(IDS.sites.s1);
    expect(slots.length).toBeGreaterThan(0);
    const count = getDb().submissions.length;
    slots.forEach((s, i) => {
      expect(submitPatrol(ctx, body(s.id, s.opensAt, `a${i}`))).toMatchObject({ ok: false, httpStatus: 409, code: "REPORT_LOCKED" });
    });
    expect(getDb().submissions).toHaveLength(count);
    expect(getDailyReport(ctxFor(IDS.users.managerHn), reportOf(IDS.sites.s1).id).data.board.summary.compliancePct).toBe(before);
  });

  it("báo cáo đã gửi KH cũng khóa", () => {
    reportOf(IDS.sites.s1).status = "sent";
    const s = missedSlots(IDS.sites.s1)[0]!;
    expect(submitPatrol(ctxFor(IDS.users.guardS1), body(s.id, s.opensAt, "sent"))).toMatchObject({ httpStatus: 409, code: "REPORT_LOCKED" });
  });

  it("giờ server quá graceUntil của ô + 12 giờ → 409 TOO_LATE dù giờ chụp nằm trong khung", () => {
    reportOf(IDS.sites.s1).status = "draft";   // báo cáo chưa duyệt: chỉ còn giới hạn 12 giờ
    const s = missedSlots(IDS.sites.s1).find((x) => Date.parse(x.graceUntil) + 12 * 3_600_000 < Date.parse(DEMO_NOW))!;
    expect(s).toBeTruthy();
    const res = submitPatrol(ctxFor(IDS.users.guardS1), body(s.id, s.opensAt, "late"));
    expect(res).toMatchObject({ ok: false, httpStatus: 409, code: "TOO_LATE" });
    expect(!res.ok && res.error).toMatch(/12 giờ/);
  });

  it("vẫn trong 12 giờ sau graceUntil (chụp offline) → nhận bình thường", () => {
    reportOf(IDS.sites.s1).status = "draft";
    const s = missedSlots(IDS.sites.s1)[0]!;
    setNow(new Date(Date.parse(s.graceUntil) + 11 * 3_600_000).toISOString());
    expect(submitPatrol(ctxFor(IDS.users.guardS1), body(s.id, s.opensAt, "ok"))).toMatchObject({ ok: true, httpStatus: 201 });
  });

  it("chưa qua graceUntil của ô cuối cùng trong ngày (ca đêm) → không cho duyệt, báo giờ hết hạn", () => {
    setNow("2026-12-10T05:00:00+07:00");
    const r = reportOf(IDS.sites.s2);
    const res = approveDailyReport(ctxFor(IDS.users.managerHn), r.id, { note: "" });
    expect(res).toEqual({ ok: false, error: "Chưa thể duyệt: còn lượt tuần tra của ngày này chưa hết hạn (đến 06:10 10/12)" });
    expect(r.status).toBe("draft");
    setNow("2026-12-10T06:11:00+07:00");
    expect(approveDailyReport(ctxFor(IDS.users.managerHn), r.id, { note: "" }).ok).toBe(true);
  });

  it("duyệt chốt số liệu: bài nộp chen vào sau duyệt không làm đổi dữ liệu báo cáo và trang /r", () => {
    const manager = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    expect(approveDailyReport(manager, r.id, { note: "Ổn" }).ok).toBe(true);
    const frozen = structuredClone(getDailyReport(manager, r.id).data);
    // Giả lập một bài nộp lọt qua (ví dụ lỗi tương lai): đẩy thẳng vào kho
    const db = getDb();
    for (const s of missedSlots(IDS.sites.s2)) {
      db.submissions.push({ id: `ps-x-${s.id}`, slotId: s.id, employeeId: "e-x", capturedAtDevice: inWindow(s.opensAt), receivedAtServer: DEMO_NOW, overallResult: "safe", note: null, photoHashes: [], photoUrls: ["data:image/jpeg;base64,AA=="], answers: [], nearDuplicate: false });
    }
    expect(getDailyReport(manager, r.id).data).toEqual(frozen);
    expect(dailyReportDataFor(db, r, new Date(DEMO_NOW))).toEqual(frozen);
    const row = listDailyReports(manager, { date: Y }).find((x) => x.id === r.id)!;
    expect(row.compliancePct).toBe(frozen.board.summary.compliancePct);
  });

  it("snapshot vẫn phản ánh trạng thái hiện tại (đã gửi KH) nhưng giữ số liệu", () => {
    const manager = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    approveDailyReport(manager, r.id, { note: "" });
    r.status = "sent";
    expect(dailyReportDataFor(getDb(), r, new Date(DEMO_NOW)).report.status).toBe("sent");
  });

  it("danh sách bảo vệ theo phân công hiệu lực vào ngày báo cáo, không theo hôm nay", () => {
    const db = getDb();
    const r = reportOf(IDS.sites.s2);
    const emp = (code: string) => db.employees.find((e) => e.code === code)!;
    // Đã rời mục tiêu từ hôm nay (endDate = ngày báo cáo) → vẫn có trong báo cáo hôm qua
    const leaver = db.assignments.find((a) => a.siteId === IDS.sites.s2 && a.endDate === null && a.assignmentRole === "guard")!;
    leaver.endDate = Y;
    // Rời trước ngày báo cáo → không có; bắt đầu sau ngày báo cáo → không có
    const gone = emp("NV0036"), future = emp("NV0037");
    db.assignments.push({ id: "sa-t-gone", employeeId: gone.id, siteId: IDS.sites.s2, projectId: r.projectId, assignmentRole: "guard", startDate: "2026-01-01", endDate: "2026-12-08", note: null });
    db.assignments.push({ id: "sa-t-future", employeeId: future.id, siteId: IDS.sites.s2, projectId: r.projectId, assignmentRole: "guard", startDate: "2026-12-10", endDate: null, note: null });
    const names = getDailyReport(ctxFor(IDS.users.managerHn), r.id).data.guards.map((g) => g.name);
    expect(names).toContain(db.employees.find((e) => e.id === leaver.employeeId)!.fullName);
    expect(names).not.toContain(gone.fullName);
    expect(names).not.toContain(future.fullName);
  });
});

// Vòng N2: báo cáo đã duyệt mà chưa có bản chốt (vd. S01 trong seed) được chốt ở lần đọc đầu
describe("N2 – chốt lười báo cáo đã duyệt không có bản chốt", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("đổi tên bảo vệ hoặc thêm điểm tuần tra sau khi duyệt không làm đổi báo cáo (trang quản trị và /r)", () => {
    const db = getDb();
    const r = reportOf(IDS.sites.s1);
    expect(r.status).toBe("approved");
    expect(db.reportSnapshots[r.id]).toBeUndefined();
    const mgr = ctxFor(IDS.users.managerHn);
    const before = getDailyReport(mgr, r.id).data;
    expect(db.reportSnapshots[r.id]).toBeDefined();
    const a = db.assignments.find((x) => x.siteId === IDS.sites.s1 && x.endDate === null)!;
    db.employees.find((e) => e.id === a.employeeId)!.fullName = "Tên Đã Đổi Sau Duyệt";
    db.patrolPoints.push({ id: "pt-n2", siteId: IDS.sites.s1, code: "S01-P9", name: "Điểm thêm sau duyệt", instruction: "", active: true });
    expect(getDailyReport(ctxFor(IDS.users.managerHn), r.id).data).toEqual(before);
    expect(dailyReportDataFor(db, r, new Date(DEMO_NOW))).toEqual(before);
    expect(JSON.stringify(before)).not.toContain("Tên Đã Đổi Sau Duyệt");
  });
  it("báo cáo nháp không bị chốt khi đọc", () => {
    const db = getDb();
    const r = reportOf(IDS.sites.s2);
    getDailyReport(ctxFor(IDS.users.managerHn), r.id);
    expect(db.reportSnapshots[r.id]).toBeUndefined();
  });
});

