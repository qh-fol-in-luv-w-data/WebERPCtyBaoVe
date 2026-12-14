import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { addAdjustment } from "@/lib/data/payroll";
import { activateFormula, createFormulaDraft, ratesForEmployee } from "@/lib/data/payroll-config";
import { formulaForPeriod } from "@/lib/mock/payroll-input";
import { calcPayslips } from "@/lib/mock/seed-dot3";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("payroll guards (L4, L9, scope)", () => {
  it("L4: formulaForPeriod chọn phiên bản có hiệu lực từ đầu kỳ đó trở về trước, giữ nguyên kỳ cũ", () => {
    const db = getDb();
    const acc = ctxFor(U.accountant);
    const v2 = createFormulaDraft(acc, { name: "Công thức 2027", expression: "gio_thuong * don_gia * 2" });
    if (!v2.ok) throw new Error("draft failed");
    expect(activateFormula(acc, v2.data.id)).toEqual({ ok: true, data: { effectiveFrom: "2026-12-01" } });

    expect(formulaForPeriod(db, "2026-11-01").version).toBe(1);
    expect(formulaForPeriod(db, "2026-12-01").version).toBe(2);
    expect(calcPayslips(db, "pp-2026-11", DEMO_NOW)[0]!.formulaSnapshot.version).toBe(1);
  });

  it("L9: addAdjustment kiểm tra sourcePeriodCode phải là kỳ đã khóa", () => {
    const comp = getDb().payComponents.find((c) => c.code === "PC_XANG")!;
    const acc = ctxFor(U.accountant);
    expect(addAdjustment(acc, "2026-12", { employeeId: "e-0002", componentId: comp.id, amountVnd: "50000", note: "Bù công tháng 11", sourcePeriodCode: "2026-12" }))
      .toMatchObject({ ok: false, fieldErrors: { sourcePeriodCode: expect.any(String) } });
    expect(addAdjustment(acc, "2026-12", { employeeId: "e-0002", componentId: comp.id, amountVnd: "50000", note: "Bù công tháng 11", sourcePeriodCode: "2026-11" }))
      .toMatchObject({ ok: true });
    expect(getDb().payrollAdjustments.at(-1)!.sourcePeriodCode).toBe("2026-11");
  });

  it("ratesForEmployee kiểm tra phạm vi nhân viên", () => {
    const base = ctxFor(U.accountant);
    const scope = { type: "branch" as const, branchId: IDS.branches.hcm };
    const scoped = { ...base, user: { ...base.user, scope }, scope };
    expect(() => ratesForEmployee(scoped, "e-0002")).toThrow(ForbiddenError);
  });
});
