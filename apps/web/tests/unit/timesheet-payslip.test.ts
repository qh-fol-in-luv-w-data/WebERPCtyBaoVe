import { beforeEach, expect, it } from "vitest";
import { timesheetPayslipHref } from "@/lib/data/timesheet-payslip";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

beforeEach(() => resetDb({ now: DEMO_NOW }));
const U = IDS.users;
const employeeOf = (uid: string) => getDb().users.find((u) => u.id === uid)!.employeeId!;
const slipOf = (employeeId: string) => getDb().payslips.find((s) => s.employeeId === employeeId && s.periodId === getDb().payrollPeriods.find((p) => p.code === "2026-11")!.id)!.id;

it("kỳ đã tính: người có payroll.read được dẫn tới phiếu trên web", () => {
  const e = employeeOf(U.guardS1);
  expect(timesheetPayslipHref(ctxFor(U.accountant), e, "2026-11")).toBe(`/luong/phieu/${slipOf(e)}`);
});
it("kỳ chưa tính: không có liên kết", () => {
  expect(timesheetPayslipHref(ctxFor(U.accountant), employeeOf(U.guardS1), "2026-12")).toBeNull();
});
it("người không mở được phiếu (quản lý, nhân sự, chỉ huy xem người khác): không có liên kết", () => {
  for (const u of [U.managerHn, U.hr, U.commanderS1]) expect(timesheetPayslipHref(ctxFor(u), employeeOf(U.guardS1), "2026-11"), u).toBeNull();
});
it("chỉ huy xem bảng công của mình: phiếu trên app khi kỳ đã khóa, chưa khóa thì không", () => {
  const e = employeeOf(U.commanderS1);
  const period = getDb().payrollPeriods.find((p) => p.code === "2026-11")!;
  expect(period.status).toBe("locked");
  expect(timesheetPayslipHref(ctxFor(U.commanderS1), e, "2026-11")).toBe(`/m/phieu-luong/${slipOf(e)}`);
  period.status = "calculated";
  expect(timesheetPayslipHref(ctxFor(U.commanderS1), e, "2026-11")).toBeNull();
});
