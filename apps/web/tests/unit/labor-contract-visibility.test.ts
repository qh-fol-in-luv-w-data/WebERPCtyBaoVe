import { beforeEach, describe, expect, it } from "vitest";
import { laborContractsOf } from "@/lib/data/contracts";
import { getEmployeeDetail } from "@/lib/data/employees";
import { ForbiddenError } from "@/lib/data/errors";
import { ratesForEmployee } from "@/lib/data/payroll-config";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

// Spec mục 4, đoạn cuối: trong tab Hợp đồng & lương, HĐ lao động cần thêm contract.labor.read, đơn giá cần thêm payroll.read
describe("C1: kế toán thấy đơn giá, không thấy HĐ lao động; nhân sự ngược lại", () => {
  it("kế toán: không hàm nào trả số HĐ lao động, vẫn thấy BHXH và đơn giá", () => {
    const contractNo = getDb().laborContracts.find((c) => c.employeeId === "e-0002")!.contractNo;
    const acc = ctxFor(U.accountant);
    expect(() => laborContractsOf(acc, "e-0002")).toThrow(ForbiddenError);
    const d = getEmployeeDetail(acc, "e-0002");
    expect(d.contracts).toBeNull();
    expect(d.can).toMatchObject({ sensitive: true, laborContracts: false });
    // Kể cả số HĐ ở tab Hồ sơ & tuân thủ
    expect(JSON.stringify(d)).not.toContain(contractNo);
    expect(d.employee.socialInsuranceNo).toMatch(/^\d{10}$/);
    expect(ratesForEmployee(acc, "e-0002").current).not.toBeNull();
  });

  it("nhân sự: thấy HĐ lao động, không đọc được đơn giá", () => {
    const hr = ctxFor(U.hr);
    expect(laborContractsOf(hr, "e-0002").length).toBeGreaterThan(0);
    expect(getEmployeeDetail(hr, "e-0002").can.laborContracts).toBe(true);
    expect(() => ratesForEmployee(hr, "e-0002")).toThrow(ForbiddenError);
  });

  it("hồ sơ ngoài phạm vi: không đọc HĐ lao động", () => {
    const hr = { ...ctxFor(U.hr) };
    hr.user = { ...hr.user, scope: { type: "branch", branchId: IDS.branches.hcm } };
    expect(() => laborContractsOf(hr, "e-0002")).toThrow(ForbiddenError);
  });
});
