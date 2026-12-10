import { beforeEach, describe, expect, it } from "vitest";
import { dashboardData } from "@/lib/data/dashboard";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { certStatus } from "@/lib/domain/employee";
import { toVnDate } from "@/lib/domain/time";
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
    expect(d.certExpiring + d.certExpired).toBeGreaterThanOrEqual(2);
    expect(d.bySite).toHaveLength(5);
    expect(d.openIncidents).toBe(getDb().incidents.filter((i) => i.status !== "resolved").length);
  });
  it("phạm vi HCM: chỉ 2 mục tiêu, 2 báo cáo chờ duyệt", () => {
    const ctx = { ...ctxFor(IDS.users.admin), scope: { type: "branch" as const, branchId: IDS.branches.hcm } };
    const d = dashboardData(ctx);
    expect(d.bySite.map((s) => s.siteId)).toEqual([IDS.sites.s4, IDS.sites.s5]);
    expect(d.pendingReports).toBe(2);
  });
  it("ngoại lệ hôm nay tối đa 8", () => {
    expect(dashboardData(ctxFor(IDS.users.admin)).exceptions.length).toBeLessThanOrEqual(8);
  });
});
