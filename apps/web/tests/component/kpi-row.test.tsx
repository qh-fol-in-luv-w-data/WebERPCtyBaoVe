// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import { PatrolLegend } from "@/components/patrol/patrol-grid";
import type { StatusSummary } from "@/lib/domain/patrol";

const sum = (over: Partial<StatusSummary> = {}): StatusSummary => ({ total: 140, on_time: 120, late: 10, missed: 6, unsafe: 2, upcoming: 0, pending_sync: 2, compliancePct: 87, ...over });

describe("PatrolKpiRow (dải KPI)", () => {
  it("ô Bỏ sót / Không an toàn > 0: là link tới ngoại lệ, có nền cảnh báo và nhãn · xem", () => {
    render(<PatrolKpiRow summary={sum()} exceptionsHref="#ngoai-le" />);
    for (const id of ["missed", "unsafe"]) {
      const cell = screen.getByTestId(`kpi-${id}`);
      expect(cell.tagName).toBe("A");
      expect(cell).toHaveAttribute("href", "#ngoai-le");
      expect(cell.className).toContain("bg-danger-bg");
      expect(cell).toHaveTextContent("· xem");
    }
  });
  it("ô Bỏ sót / Không an toàn = 0 là ô thường, không link", () => {
    render(<PatrolKpiRow summary={sum({ missed: 0, unsafe: 0 })} exceptionsHref="#ngoai-le" />);
    for (const id of ["missed", "unsafe"]) {
      const cell = screen.getByTestId(`kpi-${id}`);
      expect(cell.tagName).toBe("DIV");
      expect(cell.className).not.toContain("bg-danger-bg");
      expect(cell).not.toHaveTextContent("xem");
    }
  });
  it("không truyền exceptionsHref (trang báo cáo): vẫn nền cảnh báo nhưng không link", () => {
    render(<PatrolKpiRow summary={sum()} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByTestId("kpi-missed").className).toContain("bg-danger-bg");
  });
  it("ô chính Tuân thủ có dòng bối cảnh và giữ data-testid", () => {
    render(<PatrolKpiRow summary={sum()} />);
    expect(within(screen.getByTestId("kpi-compliance")).getByText("140 lượt")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-compliance")).toHaveTextContent("87");
    for (const id of ["on-time", "late", "pending"]) expect(screen.getByTestId(`kpi-${id}`)).toBeInTheDocument();
  });
  it("thanh phân bổ có aria-label đúng số từng phần", () => {
    render(<PatrolKpiRow summary={sum()} />);
    expect(screen.getByRole("img", { name: "Phân bổ lượt: Đúng giờ 120, Trễ 10, Bỏ sót 6, Không an toàn 2, Chờ đồng bộ 2" })).toBeInTheDocument();
  });
  it("thanh phân bổ ẩn khi tổng = 0", () => {
    render(<PatrolKpiRow summary={sum({ total: 3, on_time: 0, late: 0, missed: 0, unsafe: 0, pending_sync: 0, upcoming: 3, compliancePct: null })} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("PatrolLegend (in ấn)", () => {
  it("mỗi ô mẫu của chú giải có data-print-keep-color để bản in giữ nền", () => {
    render(<PatrolLegend />);
    const items = within(screen.getByRole("list", { name: "Chú giải trạng thái" })).getAllByRole("listitem");
    expect(items).toHaveLength(6);
    for (const li of items) expect(li.querySelector("span[aria-hidden]")).toHaveAttribute("data-print-keep-color");
  });
  it("mục Không an toàn của chú giải là nhãn đặc (spec 2.1), các mục khác là dấu hình + chữ", () => {
    render(<PatrolLegend />);
    const items = within(screen.getByRole("list", { name: "Chú giải trạng thái" })).getAllByRole("listitem");
    const unsafe = items.find((li) => li.textContent?.includes("Không an toàn"))!;
    expect(unsafe.querySelector('[data-slot="status-chip"]')).toHaveAttribute("data-variant", "solid");
    for (const li of items.filter((x) => x !== unsafe)) expect(li.querySelector('[data-variant="solid"]')).toBeNull();
  });
});
