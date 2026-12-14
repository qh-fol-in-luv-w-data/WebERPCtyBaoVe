import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULA } from "@/lib/domain/formula";
import { calcPayslip, monthPeriod, overlappingRates, pickRate } from "@/lib/domain/payroll";
import type { PayRate } from "@/lib/domain/types";

const emp = { id: "e-02", code: "NV0002", jobTitle: "Nhân viên bảo vệ" };
const rates: PayRate[] = [
  { id: "pr-title", employeeId: null, jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: 28_000, effectiveFrom: "2026-01-01", effectiveTo: null },
  { id: "pr-1", employeeId: "e-02", jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: "2026-11-01", effectiveTo: "2026-12-15" },
  { id: "pr-2", employeeId: "e-02", jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: "2026-12-16", effectiveTo: null },
];
const M = (regular: number, night = 0, overtime = 0, holiday = 0) => ({ regular, night, overtime, holiday });

describe("đơn giá theo mốc hiệu lực", () => {
  it("riêng người trước, chức danh sau, đổi giữa kỳ theo ngày", () => {
    expect(pickRate(rates, emp, "2026-12-10")!.id).toBe("pr-1");
    expect(pickRate(rates, emp, "2026-12-16")!.id).toBe("pr-2");
    expect(pickRate(rates, emp, "2026-10-31")!.id).toBe("pr-title");
    expect(pickRate(rates, { id: "e-09", jobTitle: "Nhân viên bảo vệ" }, "2026-12-10")!.id).toBe("pr-title");
    expect(pickRate(rates, { id: "e-09", jobTitle: "Kế toán" }, "2026-12-10")).toBeNull();
  });
  it("phát hiện khoảng hiệu lực chồng nhau cùng đối tượng", () => {
    expect(overlappingRates(rates, { employeeId: "e-02", jobTitle: null, effectiveFrom: "2026-12-01", effectiveTo: null }).map((r) => r.id)).toEqual(["pr-1", "pr-2"]);
    expect(overlappingRates(rates, { employeeId: "e-03", jobTitle: null, effectiveFrom: "2026-12-01", effectiveTo: null })).toEqual([]);
  });
});

describe("tính phiếu lương", () => {
  it("đổi đơn giá giữa kỳ ra hai dòng lương giờ công, cộng phụ cấp, trừ khấu trừ", () => {
    const p = calcPayslip({
      employee: emp, rates, expression: DEFAULT_FORMULA,
      records: [{ workDate: "2026-12-10", minutes: M(480) }, { workDate: "2026-12-20", minutes: M(0, 480) }],
      adjustments: [
        { componentCode: "PC_XANG", componentName: "Phụ cấp xăng xe", kind: "allowance", amountVnd: 200_000, note: "" },
        { componentCode: "KT_DONG_PHUC", componentName: "Khấu trừ đồng phục", kind: "deduction", amountVnd: 50_000, note: "Áo mưa" },
      ],
    });
    expect(p.lines.map((l) => l.amountVnd)).toEqual([240_000, 332_800, 200_000, 50_000]);
    expect([p.grossVnd, p.deductionVnd, p.netVnd]).toEqual([772_800, 50_000, 722_800]);
    expect(p.minutes).toEqual(M(480, 480));
    expect(p.rateSnapshot.map((r) => r.rateId)).toEqual(["pr-1", "pr-2"]);
    expect(p.lines[3]!.description).toBe("Khấu trừ đồng phục – Áo mưa");
  });
  it("thiếu đơn giá thì dừng, không tính 0 đồng", () => {
    expect(() => calcPayslip({ employee: { id: "e-09", code: "NV0009", jobTitle: "Kế toán" }, rates, expression: DEFAULT_FORMULA, records: [{ workDate: "2026-12-10", minutes: M(60) }], adjustments: [] }))
      .toThrow("chưa có đơn giá");
  });
  it("số tiền điều chỉnh phải là số nguyên không âm", () => {
    expect(() => calcPayslip({ employee: emp, rates, expression: DEFAULT_FORMULA, records: [], adjustments: [{ componentCode: "X", componentName: "Thưởng", kind: "allowance", amountVnd: -1, note: "" }] }))
      .toThrow("số nguyên không âm");
  });
  it("kỳ lương theo tháng", () => {
    expect(monthPeriod("2026-12")).toEqual({ code: "2026-12", startDate: "2026-12-01", endDate: "2026-12-31", cutoffDate: "2027-01-03" });
    expect(monthPeriod("2027-02").endDate).toBe("2027-02-28");
    expect(() => monthPeriod("2026-13")).toThrow("yyyy-MM");
  });
});
