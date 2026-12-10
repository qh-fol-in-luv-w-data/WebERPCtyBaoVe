import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { LABOR_BOOK_COLUMNS, laborBookRows, toCsv } from "@/lib/data/labor-book";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("sổ quản lý lao động", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("đúng 15 cột", () => expect(LABOR_BOOK_COLUMNS).toHaveLength(15));
  it("lọc chi nhánh HN: mỗi nhân viên HN một dòng (kể cả đã nghỉ), mỗi dòng 15 ô", () => {
    const rows = laborBookRows(ctxFor(IDS.users.hr), { branchId: IDS.branches.hn });
    expect(rows).toHaveLength(getDb().employees.filter((e) => e.branchId === IDS.branches.hn).length);
    for (const r of rows) expect(r.cells).toHaveLength(15);
  });
  it("cột chấm dứt HĐLĐ ghi ngày và lý do", () => {
    const nv34 = getDb().employees.find((e) => e.code === "NV0034")!;
    const row = laborBookRows(ctxFor(IDS.users.hr), { branchId: nv34.branchId }).find((r) => r.employeeId === nv34.id)!;
    expect(row.cells[14]).toBe("31/10/2026 – Nghỉ việc theo nguyện vọng");
  });
  it("quản lý HN không xem được chi nhánh HCM; CCCD bị che", () => {
    expect(() => laborBookRows(ctxFor(IDS.users.managerHn), { branchId: IDS.branches.hcm })).toThrow(ForbiddenError);
    const row = laborBookRows(ctxFor(IDS.users.managerHn), { branchId: null })[0]!;
    expect(row.cells[0]).toMatch(/CCCD 999•+\d{3}/);
  });
  it("CSV có BOM, bọc ngoặc kép khi có dấu phẩy/ngoặc kép/xuống dòng", () => {
    const csv = toCsv(["A", "B"], [["x, y", 'nói "a"'], ["dòng\n2", "z"]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toBe('﻿A,B\r\n"x, y","nói ""a"""\r\n"dòng\n2",z\r\n');
  });
});
