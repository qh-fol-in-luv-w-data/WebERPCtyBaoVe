import { beforeEach, expect, it } from "vitest";
import { approvePay } from "@/lib/data/attendance";
import { calculatePeriod, PAYROLL_CSV_HEADER, payrollCsv } from "@/lib/data/payroll";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

it("L12: CSV có BOM, cột Mẫu 01-LĐTL, số không dấu phân cách, ô có dấu phẩy được bọc, có audit", () => {
  const ctx = ctxFor(IDS.users.accountant);
  const db = getDb();
  approvePay(ctx, db.attendance.filter((r) => r.status === "time_approved" && r.workDate >= "2026-12-01").map((r) => r.id));
  calculatePeriod(ctx, "2026-12");
  db.employees.find((e) => e.id === "e-0002")!.fullName = "Trần, Văn Demo";

  const { csv, filename } = payrollCsv(ctx, "2026-12");
  expect(filename).toBe("bang-luong-2026-12.csv");
  expect(csv.startsWith("﻿")).toBe(true);
  const lines = csv.slice(1).trimEnd().split("\r\n");
  expect(lines[0]).toBe(PAYROLL_CSV_HEADER.join(","));
  expect(lines[0]).toBe("STT,Mã NV,Họ tên,Chức danh,Giờ thường,Giờ đêm,Giờ làm thêm,Giờ lễ,Lương giờ công,Phụ cấp,Tổng thu nhập,Khấu trừ,Thực lĩnh");
  const row = lines.find((l) => l.includes("NV0002"))!;
  expect(row).toContain(`"Trần, Văn Demo"`);
  const slip = db.payslips.find((s) => s.id === "ps-2026-12-NV0002")!;
  expect(row.endsWith(`,${slip.netVnd}`)).toBe(true);
  expect(lines.slice(1).every((l) => !/\d\.\d{3}/.test(l))).toBe(true);
  expect(lines.length - 1).toBe(db.payslips.filter((s) => s.periodId === "pp-2026-12").length);
  expect(db.audit.at(-1)).toMatchObject({ action: "payroll.export", userId: IDS.users.accountant });
});
