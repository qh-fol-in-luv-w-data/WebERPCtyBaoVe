import { beforeEach, describe, expect, it } from "vitest";
import * as auditLog from "@/lib/data/audit-log";
import { auditDiff, listAudit } from "@/lib/data/audit-log";
import { calculatePeriod } from "@/lib/data/payroll";
import { ForbiddenError } from "@/lib/data/errors";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Audit log (H-6)", () => {
  it("lọc module payroll chỉ trả hành động payroll.*; người không có quyền bị chặn; không có hàm sửa/xóa", () => {
    calculatePeriod(ctxFor(U.accountant), "2026-12");
    const page = listAudit(ctxFor(U.admin), { module: "payroll" });
    expect(page.total).toBeGreaterThan(0);
    expect(page.rows.every((r) => r.action.startsWith("payroll."))).toBe(true);
    expect(page.rows[0]!.action).toBe("payroll.calculate");
    expect(page.options.modules.map((m) => m.value)).toContain("payroll");
    expect(() => listAudit(ctxFor(U.hr))).toThrow(ForbiddenError);
    expect(Object.keys(auditLog).filter((k) => /update|delete|remove|edit|set/i.test(k))).toEqual([]);
  });

  it("phân trang 50 dòng, lọc theo ngày", () => {
    const all = listAudit(ctxFor(U.admin));
    expect(all.rows.length).toBeLessThanOrEqual(50);
    expect(all.pages).toBe(Math.max(1, Math.ceil(all.total / 50)));
    expect(listAudit(ctxFor(U.admin), { from: "2099-01-01" }).total).toBe(0);
  });

  it("auditDiff đánh dấu trường đổi, hiện object lồng một cấp dạng chuỗi", () => {
    const d = auditDiff({ before: { name: "A", scope: { type: "branch" }, phone: "1" }, after: { name: "B", scope: { type: "branch" }, extra: true } });
    expect(d).toEqual([
      { field: "name", before: "A", after: "B", changed: true },
      { field: "scope", before: '{"type":"branch"}', after: '{"type":"branch"}', changed: false },
      { field: "phone", before: "1", after: "—", changed: true },
      { field: "extra", before: "—", after: "true", changed: true },
    ]);
    expect(auditDiff({ before: null, after: null })).toEqual([]);
    expect(auditDiff({ before: null, after: { status: "locked" } })).toEqual([{ field: "status", before: "—", after: "locked", changed: true }]);
  });
});
