import { beforeEach, describe, expect, it } from "vitest";
import { dashboardData } from "@/lib/data/dashboard";
import { parseDashboardRange } from "@/lib/domain/dashboard-range";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { ensureSlotsFor, getDb, resetDb } from "@/lib/mock/store";
import { certStatus } from "@/lib/domain/employee";
import { coverageNote } from "@/lib/domain/patrol";
import { addDays, toVnDate } from "@/lib/domain/time";
import { ctxFor } from "./helpers";

describe("tổng quan", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("toàn công ty: 4 báo cáo chờ duyệt (s-01 đã duyệt), chứng chỉ sắp/đã hết hạn khớp dữ liệu seed", () => {
    const d = dashboardData(ctxFor(IDS.users.admin));
    expect(d.pendingReports).toBe(4);
    // Brief ghi cứng 1 sắp hết hạn, nhưng seed có 2 (NV0002 cố định + NV0029 do ngày ngẫu nhiên) → lấy từ seed (bài học 7).
    const today = toVnDate(new Date(DEMO_NOW));
    const certs = getDb().employees.filter((e) => e.status !== "terminated").flatMap((e) => getDb().qualifications.filter((q) => q.employeeId === e.id && q.qualType === "security_guard_cert").map((q) => certStatus(q.expiryDate, today)));
    expect(d.certExpiring).toBe(certs.filter((c) => c === "expiring").length);
    expect(d.certExpired).toBe(certs.filter((c) => c === "expired").length);
    expect(d.certExpiring! + d.certExpired!).toBeGreaterThanOrEqual(2);
    expect(d.bySite).toHaveLength(5);
    expect(d.openIncidents).toBe(getDb().incidents.filter((i) => i.status !== "resolved").length);
  });
  it("phạm vi HCM: chỉ 2 mục tiêu, 2 báo cáo chờ duyệt", () => {
    const ctx = { ...ctxFor(IDS.users.admin), scope: { type: "branch" as const, branchId: IDS.branches.hcm } };
    const d = dashboardData(ctx);
    expect(d.bySite!.map((s) => s.siteId)).toEqual([IDS.sites.s4, IDS.sites.s5]);
    expect(d.pendingReports).toBe(2);
  });
  it("ngoại lệ hôm nay tối đa 8", () => {
    expect(dashboardData(ctxFor(IDS.users.admin)).exceptions!.length).toBeLessThanOrEqual(8);
  });
});

// Review cuối I5 (Ruling 30, M5, M6, 1b T11): khoảng thời gian và phân quyền theo panel
describe("tổng quan – khoảng thời gian", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("mặc định và giá trị lạ → hôm qua; parseDashboardRange chỉ nhận 3 giá trị", () => {
    expect(parseDashboardRange(undefined)).toBe("hom-qua");
    expect(parseDashboardRange("7-ngay")).toBe("7-ngay");
    expect(parseDashboardRange("30-ngay")).toBe("30-ngay");
    expect(parseDashboardRange("365-ngay")).toBe("hom-qua");
    expect(parseDashboardRange(["7-ngay"])).toBe("hom-qua");
    const d = dashboardData(ctxFor(IDS.users.admin));
    expect(d.range).toEqual({ key: "hom-qua", label: "hôm qua", from: "2026-12-09", to: "2026-12-09" });
    expect(dashboardData(ctxFor(IDS.users.admin), "rac" as never).range.key).toBe("hom-qua");
  });
  // Vòng N1 (Ruling F-4): số liệu khoảng không phụ thuộc trang nào đã được mở (ô được sinh cho MỌI ngày trong khoảng)
  it("7 ngày: kết quả như nhau trước và sau khi ai đó mở lưới một ngày cũ; ghi chú phủ dữ liệu đúng", () => {
    const w = dashboardData(ctxFor(IDS.users.admin), "7-ngay");
    expect(w.range).toEqual({ key: "7-ngay", label: "7 ngày qua", from: "2026-12-03", to: "2026-12-09" });
    expect(w.coverage).toEqual({ days: 1, total: 7 });
    expect(coverageNote(w.coverage!)).toBe("Có số liệu 1/7 ngày");
    for (const d of ["2026-12-05", "2026-12-03", "2026-11-20"]) {
      ensureSlotsFor(d);
      expect(dashboardData(ctxFor(IDS.users.admin), "7-ngay")).toEqual(w);
    }
    const y = dashboardData(ctxFor(IDS.users.admin), "hom-qua");
    expect(y.coverage).toEqual({ days: 1, total: 1 });
    expect(coverageNote(y.coverage!)).toBeNull();
    expect(w.bySite).toEqual(y.bySite);   // seed chỉ có số liệu từ hôm qua
    const m = dashboardData(ctxFor(IDS.users.admin), "30-ngay");
    expect(m.range.from).toBe("2026-11-10");
    expect(m.coverage).toEqual({ days: 1, total: 30 });
  });
  it("lịch seed có createdAt = ngày sớm nhất seed có dữ liệu (ô và bài nộp), ngày trước đó không sinh ô", () => {
    const db = getDb();
    const firstSlotDate = db.slots.map((s) => s.slotDate).sort()[0]!;
    const slotDateOf = new Map(db.slots.map((s) => [s.id, s.slotDate]));
    const firstSubDate = db.submissions.map((s) => slotDateOf.get(s.slotId)!).sort()[0]!;
    expect(firstSubDate).toBe(firstSlotDate);
    for (const sch of db.schedules) expect(sch.createdAt).toBe(`${firstSlotDate}T00:00:00+07:00`);
    const count = db.slots.length;
    ensureSlotsFor(addDays(firstSlotDate, -1));
    ensureSlotsFor("2026-11-01");
    expect(db.slots).toHaveLength(count);
  });
});

describe("tổng quan – panel theo quyền", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("thiếu patrol.read (nhân sự, kế toán): không trả số liệu tuần tra/ngoại lệ/sự cố/tuân thủ theo mục tiêu", () => {
    for (const u of [IDS.users.hr, IDS.users.accountant]) {
      const d = dashboardData(ctxFor(u));
      expect(d.today).toBeNull();
      expect(d.yesterday).toBeNull();
      expect(d.bySite).toBeNull();
      expect(d.exceptions).toBeNull();
      expect(d.openIncidents).toBeNull();
    }
  });
  it("thiếu report.read: không trả số báo cáo chờ duyệt (link đích bị chặn)", () => {
    expect(dashboardData(ctxFor(IDS.users.hr)).pendingReports).toBeNull();
    expect(dashboardData(ctxFor(IDS.users.commanderS1)).pendingReports).toBe(0);
  });
  it("đủ quyền (admin, chỉ huy): có số liệu tuần tra", () => {
    expect(dashboardData(ctxFor(IDS.users.admin)).today).not.toBeNull();
    expect(dashboardData(ctxFor(IDS.users.commanderS1)).bySite).toHaveLength(1);
  });
});

