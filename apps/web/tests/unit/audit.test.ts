import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDb } from "@/lib/mock/store";
import { DEMO_NOW } from "@/lib/mock/fixtures";
import { auditFor, recordAudit } from "@/lib/data/audit";

describe("audit", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));
  it("ghi và đọc lại theo đối tượng, mới nhất trước", () => {
    const db = getDb();
    recordAudit(db, { userId: "u1", action: "employee.create", entityType: "employee", entityId: "e-x", summary: "Tạo hồ sơ", before: null, after: { a: 1 } });
    recordAudit(db, { userId: "u1", action: "employee.update", entityType: "employee", entityId: "e-x", summary: "Sửa địa chỉ", before: { a: 1 }, after: { a: 2 } });
    const list = auditFor(db, "employee", "e-x");
    expect(list.map((x) => x.summary)).toEqual(["Sửa địa chỉ", "Tạo hồ sơ"]);
    expect(list[0]!.occurredAt).toBe("2026-12-10T21:30:00+07:00");
  });
});
