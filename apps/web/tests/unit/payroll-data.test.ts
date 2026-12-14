import { beforeEach, describe, expect, it } from "vitest";
import { approvePay, approveTime, editTimes } from "@/lib/data/attendance";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { addAdjustment, calculatePeriod, createPeriod, getPeriod, listPeriods, lockPeriod, removeAdjustment, STALE_MESSAGE } from "@/lib/data/payroll";
import { activateFormula, addPayRate, createFormulaDraft } from "@/lib/data/payroll-config";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import { getPayslip, myPayslips } from "@/lib/data/payslips";
import { calcPayslip } from "@/lib/domain/payroll";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const CUR = "2026-12", PREV = "2026-11";
const acc = () => ctxFor(U.accountant);
const inCur = (d: string) => d >= "2026-12-01" && d <= "2026-12-31";

/** Kế toán duyệt lương mọi bản đã duyệt công trong kỳ này */
function approveAllTimeApproved() {
  const ids = getDb().attendance.filter((r) => r.status === "time_approved" && inCur(r.workDate)).map((r) => r.id);
  const res = approvePay(acc(), ids);
  expect(res.ok).toBe(true);
  return ids.length;
}

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("tính lương", () => {
  it("L7: thiếu đơn giá chức danh → trả danh sách, không tạo phiếu nào", () => {
    approveAllTimeApproved();
    const db = getDb();
    db.payRates = db.payRates.filter((r) => r.id !== "pr-bv");
    const res = calculatePeriod(acc(), CUR);
    expect(res.ok).toBe(true);
    if (!res.ok || !("missingRates" in res.data)) throw new Error("phải trả missingRates");
    // Bảo vệ có công đã duyệt lương mà không có đơn giá riêng (NV0002 có đơn giá riêng nên không thiếu)
    const expected = new Set(db.attendance.filter((r) => r.status === "pay_approved" && inCur(r.workDate))
      .map((r) => db.employees.find((e) => e.id === r.employeeId)!)
      .filter((e) => e.jobTitle === "Nhân viên bảo vệ" && !db.payRates.some((x) => x.employeeId === e.id)).map((e) => e.id));
    expect(expected.size).toBeGreaterThan(1);
    expect(new Set(res.data.missingRates.map((m) => m.employeeId))).toEqual(expected);
    expect(res.data.missingRates.every((m) => m.dates.length > 0)).toBe(true);
    expect(db.payslips.some((s) => s.periodId === "pp-2026-12")).toBe(false);
    expect(db.payrollPeriods.find((p) => p.code === CUR)!.status).toBe("open");
  });

  it("L5: đơn giá đổi giữa kỳ → 2 dòng lương giờ công, tổng khớp calcPayslip chạy độc lập", () => {
    approveAllTimeApproved();
    const res = calculatePeriod(acc(), CUR);
    expect(res.ok && "payslips" in res.data && res.data.payslips > 0).toBe(true);
    const db = getDb();
    const slip = db.payslips.find((s) => s.id === "ps-2026-12-NV0002")!;
    const hourly = slip.lines.filter((l) => l.componentCode === "LUONG_GIO");
    expect(hourly.map((l) => l.unitAmountVnd)).toEqual([30_000, 32_000]);
    const e = db.employees.find((x) => x.id === slip.employeeId)!;
    const records = db.attendance.filter((r) => r.employeeId === e.id && r.status === "pay_approved" && inCur(r.workDate));
    const alone = calcPayslip({ employee: e, records, rates: db.payRates, expression: slip.formulaSnapshot.expression, adjustments: [] });
    expect(hourly.reduce((s, l) => s + l.amountVnd, 0)).toBe(alone.grossVnd);
    expect(slip.rateSnapshot.map((r) => r.source)).toEqual(["employee", "employee"]);
    expect(db.audit.some((a) => a.action === "payroll.calculate")).toBe(true);
  });

  it("L4: kích hoạt công thức v2 → v1 ngừng dùng, phiếu lưu phiên bản 2", () => {
    const bad = createFormulaDraft(acc(), { name: "Lương thử", expression: "gio_thuong * (don_gia" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.fieldErrors?.expression).toMatch(/\S/);
    const good = createFormulaDraft(acc(), { name: "Lương giờ công 2027", expression: "gio_thuong * don_gia + gio_dem * don_gia * 1.35 + gio_them * don_gia * 1.5 + gio_le * don_gia * 3" });
    expect(good.ok && good.data.version).toBe(2);
    if (!good.ok) return;
    const act = activateFormula(acc(), good.data.id);
    expect(act.ok && act.data.effectiveFrom).toBe("2026-12-01");
    const db = getDb();
    expect(db.payFormulas.find((f) => f.version === 1)!.status).toBe("retired");
    approveAllTimeApproved();
    calculatePeriod(acc(), CUR);
    const slips = db.payslips.filter((s) => s.periodId === "pp-2026-12");
    expect(slips.length).toBeGreaterThan(0);
    expect(slips.every((s) => s.formulaSnapshot.version === 2)).toBe(true);
    // Phiếu kỳ đã khóa giữ nguyên snapshot cũ (L11)
    expect(db.payslips.filter((s) => s.periodId === "pp-2026-11").every((s) => s.formulaSnapshot.version === 1)).toBe(true);
  });
});

describe("khóa kỳ", () => {
  it("L8: dữ liệu đổi sau lần tính, còn bản chưa duyệt → không khóa; tính lại + duyệt hết → khóa được", () => {
    const db = getDb();
    expect(lockPeriod(acc(), CUR)).toEqual({ ok: false, error: "Tính lương trước khi khóa kỳ." });
    // Duyệt lương phần lớn, giữ lại một bản để duyệt sau lần tính
    const ready = db.attendance.filter((r) => r.status === "time_approved" && inCur(r.workDate));
    const held = ready.pop()!;
    approvePay(acc(), ready.map((r) => r.id));
    calculatePeriod(acc(), CUR);
    approvePay(acc(), [held.id]);
    const pendingCount = db.attendance.filter((r) => ["open", "pending", "time_approved"].includes(r.status) && inCur(r.workDate)).length;
    expect(pendingCount).toBeGreaterThan(0);
    const first = lockPeriod(acc(), CUR);
    expect(first.ok).toBe(false);
    if (!first.ok) expect(first.error).toBe(`Còn ${pendingCount} bản chấm công trong kỳ chưa duyệt lương. Duyệt hoặc từ chối trước khi khóa.`);

    // Xử lý hết bản còn lại: bản đang làm dở coi như bị từ chối, bản chờ duyệt công được duyệt cả hai bước
    for (const r of db.attendance.filter((x) => x.status === "open" && inCur(x.workDate))) r.status = "rejected";
    const pend = db.attendance.filter((r) => r.status === "pending" && inCur(r.workDate)).map((r) => r.id);
    expect(approveTime(ctxFor(U.admin), pend).ok).toBe(true);
    expect(approvePay(acc(), pend).ok).toBe(true);
    expect(lockPeriod(acc(), CUR)).toEqual({ ok: false, error: STALE_MESSAGE });
    expect(getPeriod(acc(), CUR).checks.stale).toBe(true);

    calculatePeriod(acc(), CUR);
    const detail = getPeriod(acc(), CUR);
    expect(detail.checks).toMatchObject({ stale: false, pendingTotal: 0, periodEnded: false, canLock: false });
    expect(lockPeriod(acc(), CUR)).toEqual({ ok: false, error: "Chỉ khóa kỳ sau ngày cuối kỳ (31/12/2026)." });
    const afterEnd = { ...acc(), now: new Date("2027-01-02T09:00:00+07:00") };
    expect(getPeriod(afterEnd, CUR).checks.canLock).toBe(true);
    expect(lockPeriod(afterEnd, CUR)).toEqual({ ok: true, data: undefined });
    expect(db.payrollPeriods.find((p) => p.code === CUR)!.status).toBe("locked");
    expect(getPeriod(acc(), CUR).activity.map((a) => a.action)).toContain("payroll.lock");
  });

  it("L9: sau khóa chặn điều chỉnh, đơn giá lùi ngày và sửa chấm công của kỳ", () => {
    expect(() => addAdjustment(acc(), PREV, { employeeId: "e-0002", componentId: getDb().payComponents.find((c) => c.code === "PC_XANG")!.id, amountVnd: "100000", note: "Bù xăng tháng trước" }))
      .toThrow(PayrollLockedError);
    const rate = addPayRate(acc(), { target: "job_title", employeeId: "", jobTitle: "Lái xe", hourlyRateVnd: "30000", effectiveFrom: "2026-11-20", effectiveTo: "" });
    expect(rate.ok).toBe(false);
    if (!rate.ok) expect(rate.fieldErrors?.effectiveFrom).toBe("Ngày bắt đầu phải sau 30/11/2026 (kỳ lương đã khóa)");
    const novRec = getDb().attendance.find((r) => r.workDate >= "2026-11-01" && r.workDate <= "2026-11-30")!;
    expect(() => editTimes(ctxFor(U.admin), novRec.id, { checkInDate: novRec.workDate, checkInTime: "06:00", checkOutDate: novRec.workDate, checkOutTime: "12:00", reason: "Sửa giờ sau khóa" }))
      .toThrow(PayrollLockedError);
    const adj = getDb().payrollAdjustments.find((a) => a.periodId === "pp-2026-11")!;
    expect(() => removeAdjustment(acc(), adj.id)).toThrow(PayrollLockedError);
    expect(() => calculatePeriod(acc(), PREV)).toThrow(PayrollLockedError);
  });

  it("L10: thêm và xóa điều chỉnh ở kỳ đang mở, có audit", () => {
    const comp = getDb().payComponents.find((c) => c.code === "KT_DONG_PHUC")!;
    const invalid = addAdjustment(acc(), CUR, { employeeId: "e-0002", componentId: comp.id, amountVnd: "-5", note: "x" });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(Object.keys(invalid.fieldErrors ?? {}).sort()).toEqual(["amountVnd", "note"]);
    const res = addAdjustment(acc(), CUR, { employeeId: "e-0002", componentId: comp.id, amountVnd: "120000", note: "Mất thẻ ra vào" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(getPeriod(acc(), CUR).adjustments.find((a) => a.id === res.data.id)).toMatchObject({ employeeCode: "NV0002", componentName: comp.name, amountVnd: 120_000 });
    expect(removeAdjustment(acc(), res.data.id).ok).toBe(true);
    expect(getPeriod(acc(), CUR).activity.map((a) => a.action)).toEqual(expect.arrayContaining(["payroll.adjust", "payroll.adjust_remove"]));
  });

  it("L6: không tạo kỳ mới khi kỳ liền trước chưa khóa", () => {
    expect(createPeriod(acc())).toEqual({ ok: false, error: "Kỳ 2026-12 chưa khóa. Khóa kỳ đó trước khi tạo kỳ mới." });
    getDb().payrollPeriods.find((p) => p.code === CUR)!.status = "locked";
    expect(createPeriod(acc())).toEqual({ ok: true, data: { code: "2027-01" } });
    expect(listPeriods(acc()).map((p) => p.code)).toEqual(["2027-01", CUR, PREV]);
    expect(getPeriod(acc(), "2027-01").period).toMatchObject({ startDate: "2027-01-01", endDate: "2027-01-31", cutoffDate: "2027-02-03", status: "open" });
  });
});

describe("quyền xem (NFR-1, L13)", () => {
  it("quản lý chi nhánh không xem được kỳ lương", () => {
    expect(() => getPeriod(ctxFor(U.managerHn), CUR)).toThrow(ForbiddenError);
    expect(() => listPeriods(ctxFor(U.managerHn))).toThrow(ForbiddenError);
  });

  it("bảo vệ chỉ thấy phiếu của mình ở kỳ đã khóa", () => {
    const guard = ctxFor(U.guardS1);
    const other = getDb().payslips.find((s) => s.periodId === "pp-2026-11" && s.employeeId !== "e-0002")!;
    expect(() => getPayslip(guard, other.id)).toThrow(NotFoundError);
    expect(getPayslip(guard, "ps-2026-11-NV0002").employee.code).toBe("NV0002");
    approveAllTimeApproved();
    calculatePeriod(acc(), CUR);
    expect(getDb().payslips.some((s) => s.id === "ps-2026-12-NV0002")).toBe(true);
    expect(() => getPayslip(guard, "ps-2026-12-NV0002")).toThrow(NotFoundError);
    expect(myPayslips(guard).map((p) => p.periodCode)).toEqual([PREV]);
    expect(getPayslip(acc(), "ps-2026-12-NV0002").periodStatus).toBe("calculated");
    expect(() => getPayslip(ctxFor(U.hr), "ps-2026-11-NV0002")).toThrow(ForbiddenError);
  });
});
