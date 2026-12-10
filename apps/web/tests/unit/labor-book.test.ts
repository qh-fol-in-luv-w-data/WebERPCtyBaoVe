import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { auditFor } from "@/lib/data/audit";
import { LABOR_BOOK_COLUMNS, exportLaborBookCsv, laborBookRows, toCsv } from "@/lib/data/labor-book";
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
  it("chống chèn công thức: = + - @ tab được thêm dấu nháy đơn; chuỗi tiếng Việt thường giữ nguyên", () => {
    const csv = toCsv(["A"], [["=1+1"], ["+1"], ["-1"], ["@a"], ["\tx"], ["Nguyễn Văn An"]]);
    expect(csv).toBe("\uFEFFA\r\n'=1+1\r\n'+1\r\n'-1\r\n'@a\r\n'\tx\r\nNguyễn Văn An\r\n");
  });
  it("nhân sự thấy đủ CCCD; quản lý HN thấy bị che", () => {
    const hr = laborBookRows(ctxFor(IDS.users.hr), { branchId: IDS.branches.hn })[0]!;
    expect(hr.cells[0]).toMatch(/CCCD 999\d{9}(;|$)/);
    const mgr = laborBookRows(ctxFor(IDS.users.managerHn), { branchId: null })[0]!;
    expect(mgr.cells[0]).not.toMatch(/999\d{9}/);
  });
  it("xuất CSV ghi audit; chỉ huy bị từ chối và không ghi audit", () => {
    const { csv, filename } = exportLaborBookCsv(ctxFor(IDS.users.hr), IDS.branches.hn);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(filename).toBe("so-quan-ly-lao-dong-HN-2026-12-10.csv");
    const log = auditFor(getDb(), "report", "so-quan-ly-lao-dong");
    expect(log).toHaveLength(1);
    expect(log[0]!.action).toBe("labor_book.export");
    expect(() => exportLaborBookCsv(ctxFor(IDS.users.commanderS1), null)).toThrow(ForbiddenError);
    expect(auditFor(getDb(), "report", "so-quan-ly-lao-dong")).toHaveLength(1);
  });
});
