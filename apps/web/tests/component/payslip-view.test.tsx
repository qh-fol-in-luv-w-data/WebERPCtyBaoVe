// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PayslipView } from "@/components/payroll/payslip-view";
import type { PayslipDetail } from "@/lib/data/payslips";

const detail: PayslipDetail = {
  id: "ps-2026-11-NV0002", periodCode: "2026-11", periodStart: "2026-11-01", periodEnd: "2026-11-30", periodStatus: "locked",
  company: { name: "Công ty Dịch vụ Bảo vệ (demo)", hotline: "1900 0000 (demo)" },
  employee: { id: "e-0002", code: "NV0002", name: "Nguyễn Văn Demo", jobTitle: "Nhân viên bảo vệ", siteNames: ["Tòa nhà An Phú (demo)"] },
  minutes: { regular: 9600, night: 2400, overtime: 120, holiday: 0 },
  earnings: [
    { componentCode: "LUONG_GIO", kind: "earning", description: "Lương giờ công – đơn giá 30.000 ₫/giờ từ 01/11/2026", quantity: 120, unitAmountVnd: 30_000, amountVnd: 3_900_000 },
    { componentCode: "LUONG_GIO", kind: "earning", description: "Lương giờ công – đơn giá 32.000 ₫/giờ từ 16/11/2026", quantity: 82, unitAmountVnd: 32_000, amountVnd: 2_800_000 },
  ],
  allowances: [{ componentCode: "PC_XANG", kind: "allowance", description: "Phụ cấp xăng xe – Đi tuần khu vực xa", quantity: null, unitAmountVnd: null, amountVnd: 300_000 }],
  deductions: [{ componentCode: "KT_DONG_PHUC", kind: "deduction", description: "Khấu trừ đồng phục", quantity: null, unitAmountVnd: null, amountVnd: 150_000 }],
  grossVnd: 7_000_000, deductionVnd: 150_000, netVnd: 6_850_000,
  rateSnapshot: [{ rateId: "pr-a", hourlyRateVnd: 30_000, effectiveFrom: "2026-11-01", source: "employee" }, { rateId: "pr-b", hourlyRateVnd: 32_000, effectiveFrom: "2026-11-16", source: "employee" }],
  formulaSnapshot: { code: "LUONG_GIO", version: 1, expression: "gio_thuong * don_gia" }, calculatedAt: "2026-12-03T10:00:00+07:00",
};

describe("PayslipView", () => {
  it("đủ 6 khối theo đúng thứ tự spec 6.7", () => {
    const { container } = render(<PayslipView detail={detail} variant="web" />);
    const ids = [...container.querySelectorAll("[data-testid^='phieu-']")].map((el) => el.getAttribute("data-testid"));
    expect(ids).toEqual(["phieu-dau-phieu", "phieu-gio-cong", "phieu-thu-nhap", "phieu-khau-tru", "phieu-thuc-linh", "phieu-can-cu"]);
    expect(screen.getByText("NV0002")).toBeInTheDocument();
    expect(within(screen.getByTestId("phieu-dau-phieu")).getByText(/Công ty Dịch vụ Bảo vệ.*1900 0000/)).toBeInTheDocument();
    expect(within(screen.getByTestId("phieu-gio-cong")).getByText("160")).toBeInTheDocument();
    expect(within(screen.getByTestId("phieu-thu-nhap")).getAllByText(/Lương giờ công/)).toHaveLength(2);
    expect(within(screen.getByTestId("phieu-khau-tru")).getByText("Khấu trừ đồng phục")).toBeInTheDocument();
  });

  it("thực lĩnh là số lớn nhất, căn cứ tính thu gọn mặc định", () => {
    render(<PayslipView detail={detail} variant="app" />);
    const net = screen.getByTestId("thuc-linh");
    expect(net.textContent?.replace(/\D/g, "")).toBe("6850000");
    expect(net.className).toContain("text-3xl");
    expect(document.querySelectorAll(".text-3xl, .text-4xl, .text-2xl")).toHaveLength(1);
    const details = screen.getByTestId("phieu-can-cu").querySelector("details")!;
    expect(details.open).toBe(false);
    expect(within(details).getByText(/phiên bản 1/)).toBeInTheDocument();
  });
});
