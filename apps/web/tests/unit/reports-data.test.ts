import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { approveDailyReport, buildDailyReportData, createReportLink, getDailyReport, listDailyReports, resolveAccessToken, revokeReportLink } from "@/lib/data/reports";
import { isRealDate } from "@/lib/domain/time";
import { DEMO_NOW, DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const Y = "2026-12-09";
const reportOf = (siteId: string) => getDb().dailyReports.find((r) => r.siteId === siteId && r.reportDate === Y)!;

describe("báo cáo ngày", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("quản lý HN thấy 3 báo cáo hôm qua, số liệu khớp lưới", () => {
    const rows = listDailyReports(ctxFor(IDS.users.managerHn), { date: Y });
    expect(rows.map((r) => r.siteId)).toEqual([IDS.sites.s1, IDS.sites.s2, IDS.sites.s3]);
    const d = getDailyReport(ctxFor(IDS.users.managerHn), rows[1]!.id);
    expect(rows[1]!.compliancePct).toBe(d.data.board.summary.compliancePct);
  });
  it("ngày đã qua chưa có báo cáo thì tự tạo bản nháp", () => {
    const rows = listDailyReports(ctxFor(IDS.users.admin), { date: "2026-12-08" });
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.status === "draft")).toBe(true);
  });
  it("duyệt: chỉ người có report.approve; ghi người duyệt, ghi chú, audit", () => {
    const r = reportOf(IDS.sites.s2);
    expect(() => approveDailyReport(ctxFor(IDS.users.commanderS1), r.id, { note: "" })).toThrow(ForbiddenError);
    expect(approveDailyReport(ctxFor(IDS.users.managerHn), r.id, { note: "Ca đêm ổn định." }).ok).toBe(true);
    const d = getDailyReport(ctxFor(IDS.users.managerHn), r.id);
    expect(d.data.report.status).toBe("approved");
    expect(d.data.approvedByName).toBe("Quản lý CN Hà Nội");
    expect(d.data.report.commanderNote).toBe("Ca đêm ổn định.");
  });
  it("không tạo link cho báo cáo chưa duyệt; tạo link sau duyệt → token mở được, lưu hash", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    expect(createReportLink(ctx, r.id, { contactId: "cc-01" }).ok).toBe(false);
    approveDailyReport(ctx, r.id, { note: "" });
    const res = createReportLink(ctx, r.id, { contactId: "cc-01" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.path).toMatch(/^\/r\/[A-Za-z0-9_-]{32}$/);
    expect(JSON.stringify(getDb().accessLinks)).not.toContain(res.data.token);
    expect(resolveAccessToken(getDb(), res.data.token, new Date(DEMO_NOW))?.report.id).toBe(r.id);
    expect(getDailyReport(ctx, r.id).data.report.status).toBe("sent");
  });
  it("người nhận phải là liên hệ của đúng khách hàng", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    approveDailyReport(ctx, r.id, { note: "" });
    const res = createReportLink(ctx, r.id, { contactId: "cc-03" });
    expect(!res.ok && res.fieldErrors?.contactId).toBe("Người nhận không thuộc khách hàng của mục tiêu này");
  });
  it("token seed: còn hiệu lực mở được; thu hồi/hết hạn/sai trả null", () => {
    const now = new Date(DEMO_NOW);
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s1Yesterday, now)?.link.siteId).toBe(IDS.sites.s1);
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s3Revoked, now)).toBeNull();
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s2Expired, now)).toBeNull();
    expect(resolveAccessToken(getDb(), "khong-ton-tai", now)).toBeNull();
  });
  it("thu hồi link làm token mất hiệu lực", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s1);
    const link = getDb().accessLinks.find((l) => l.siteId === IDS.sites.s1)!;
    expect(revokeReportLink(ctx, r.id, link.id).ok).toBe(true);
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s1Yesterday, new Date(DEMO_NOW))).toBeNull();
  });

  // Bổ sung ngoài brief: kiểm tra bảo mật phía server.
  it("id báo cáo không tồn tại → NotFoundError; báo cáo ngoài phạm vi → ForbiddenError", () => {
    const hn = ctxFor(IDS.users.managerHn);
    expect(() => getDailyReport(hn, "dr-khong-co")).toThrow(NotFoundError);
    expect(() => approveDailyReport(hn, "dr-khong-co", { note: "" })).toThrow(NotFoundError);
    expect(() => createReportLink(hn, "dr-khong-co", { contactId: "cc-01" })).toThrow(NotFoundError);
    const hcm = reportOf(IDS.sites.s4);
    expect(() => getDailyReport(hn, hcm.id)).toThrow(ForbiddenError);
    expect(() => approveDailyReport(hn, hcm.id, { note: "" })).toThrow(ForbiddenError);
    expect(() => createReportLink(hn, hcm.id, { contactId: "cc-03" })).toThrow(ForbiddenError);
    expect(() => revokeReportLink(hn, hcm.id, "al-x")).toThrow(ForbiddenError);
    expect(listDailyReports(hn, { date: Y }).some((r) => r.siteId === IDS.sites.s4)).toBe(false);
  });
  it("người không có report.approve không tạo/thu hồi được link", () => {
    const cmd = ctxFor(IDS.users.commanderS1);
    const r = reportOf(IDS.sites.s1);
    const link = getDb().accessLinks.find((l) => l.siteId === IDS.sites.s1)!;
    expect(() => createReportLink(cmd, r.id, { contactId: "cc-01" })).toThrow(ForbiddenError);
    expect(() => revokeReportLink(cmd, r.id, link.id)).toThrow(ForbiddenError);
    expect(() => listDailyReports(ctxFor(IDS.users.hr), { date: Y })).toThrow(ForbiddenError);
  });
  it("không thu hồi được link của báo cáo khác", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const other = getDb().accessLinks.find((l) => l.siteId === IDS.sites.s3)!;
    expect(() => revokeReportLink(ctx, reportOf(IDS.sites.s1).id, other.id)).toThrow(NotFoundError);
  });
  it("người nhận không bật nhận báo cáo ngày bị từ chối phía server", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    approveDailyReport(ctx, r.id, { note: "" });
    getDb().contacts.find((c) => c.id === "cc-01")!.receiveDailyReport = false;
    const res = createReportLink(ctx, r.id, { contactId: "cc-01" });
    expect(!res.ok && res.fieldErrors?.contactId).toBeTruthy();
  });
  it("token ngẫu nhiên, khác nhau; link hết hạn sau 7 ngày thì không mở được", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    approveDailyReport(ctx, r.id, { note: "" });
    const a = createReportLink(ctx, r.id, { contactId: "cc-01" });
    const b = createReportLink(ctx, r.id, { contactId: "cc-01" });
    if (!a.ok || !b.ok) throw new Error("tạo link lỗi");
    expect(a.data.token).not.toBe(b.data.token);
    expect(resolveAccessToken(getDb(), a.data.token, new Date(Date.parse(DEMO_NOW) + 8 * 86_400_000))).toBeNull();
  });
  it("link của báo cáo còn nháp không mở được", () => {
    const r = reportOf(IDS.sites.s1);
    r.status = "draft";
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s1Yesterday, new Date(DEMO_NOW))).toBeNull();
  });

  it("ngày không hợp lệ hoặc quá 31 ngày không tạo bản nháp", () => {
    const admin = ctxFor(IDS.users.admin);
    const before = getDb().dailyReports.length;
    for (const d of ["2026-02-31", "2026-13-45", "0000-00-00", "9999-99-99", "rac", "", "2026-12-10", "2026-12-20", "2026-10-30"]) expect(listDailyReports(admin, { date: d })).toEqual([]);
    expect(getDb().dailyReports.length).toBe(before);
    expect(listDailyReports(admin, { date: "2026-11-09" }).length).toBeGreaterThan(0);
  });
  it("ngày trước khi mục tiêu thuộc dự án không tạo nháp; dùng dòng dự án phủ đúng ngày", () => {
    const db = getDb();
    const ps = db.projectSites.find((x) => x.siteId === IDS.sites.s1 && x.toDate === null)!;
    ps.fromDate = "2026-12-08";
    db.dailyReports = db.dailyReports.filter((r) => !(r.siteId === IDS.sites.s1 && r.reportDate === "2026-12-07"));
    const rows = listDailyReports(ctxFor(IDS.users.admin), { date: "2026-12-07" });
    expect(rows.some((r) => r.siteId === IDS.sites.s1)).toBe(false);
    ps.fromDate = "2026-01-01"; ps.toDate = "2026-12-06";
    expect(listDailyReports(ctxFor(IDS.users.admin), { date: "2026-12-07" }).some((r) => r.siteId === IDS.sites.s1)).toBe(false);
  });
  it("dữ liệu báo cáo dùng cho trang công khai không chứa trường nội bộ", () => {
    const now = new Date(DEMO_NOW);
    for (const siteId of [IDS.sites.s1, IDS.sites.s2, IDS.sites.s3]) {
      const json = JSON.stringify(buildDailyReportData(getDb(), reportOf(siteId), now));
      for (const k of ["idNumber", "\"reportedBy\"", "\"approvedBy\"", "taxCode", "\"lat\"", "\"lng\"", "submissionId", "customerId"]) expect(json).not.toContain(k);
      expect(json).not.toMatch(/NV\d{3,}/);
      for (const u of Object.values(IDS.users)) expect(json).not.toContain(`"${u}"`);
    }
  });
  it("người không có report.approve nhận contacts rỗng", () => {
    const r = reportOf(IDS.sites.s1);
    expect(getDailyReport(ctxFor(IDS.users.commanderS1), r.id).contacts).toEqual([]);
    expect(getDailyReport(ctxFor(IDS.users.managerHn), r.id).contacts.length).toBeGreaterThan(0);
  });
  it("isRealDate từ chối ngày ngoài khoảng mà không ném lỗi", () => {
    for (const d of ["2026-13-45", "0000-00-00", "9999-99-99", "2026-02-31", "2026-1-1", ""]) expect(isRealDate(d)).toBe(false);
    expect(isRealDate("2026-12-09")).toBe(true);
    expect(isRealDate("2028-02-29")).toBe(true);
  });
});
