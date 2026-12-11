// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META, TONE_SHAPE } from "@/components/patterns/status-config";
import type { SlotStatus } from "@/lib/domain/types";

const SHAPE_BY_STATUS: Record<SlotStatus, string> = {
  on_time: "dot", late: "half", missed: "x", unsafe: "triangle", pending_sync: "dashed-ring", upcoming: "ring",
};

describe("StatusChip", () => {
  it.each(Object.entries(SHAPE_BY_STATUS))("%s có dấu hình %s ẩn với trình đọc màn hình và luôn có chữ", (status, shape) => {
    const { container } = render(<StatusChip status={status as SlotStatus} />);
    expect(screen.getByText(SLOT_STATUS_META[status as SlotStatus].label)).toBeInTheDocument();
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("data-shape")).toBe(shape);
    expect(svg.getAttribute("aria-hidden")).toBe("true");
  });
  it("mỗi trạng thái một hình khác nhau", () => {
    expect(new Set(Object.values(TONE_SHAPE)).size).toBe(6);
  });
  it("chỉ unsafe là nhãn đặc", () => {
    for (const status of Object.keys(SHAPE_BY_STATUS) as SlotStatus[]) {
      const { container, unmount } = render(<StatusChip status={status} />);
      expect(container.firstElementChild!.getAttribute("data-variant")).toBe(status === "unsafe" ? "solid" : "mark");
      unmount();
    }
  });
  it("nhãn đặc unsafe: tam giác cùng màu chữ trắng của nhãn; chip thường giữ màu dấu", () => {
    const { container, unmount } = render(<StatusChip status="unsafe" />);
    const cls = container.querySelector("svg")!.getAttribute("class")!.split(/\s+/);
    expect(cls).toContain("text-status-unsafe-fg");
    expect(cls).not.toContain("text-status-unsafe-mark");
    unmount();
    const late = render(<StatusChip status="late" />);
    expect(late.container.querySelector("svg")!.getAttribute("class")).toContain("text-status-late-mark");
  });
  it("chip theo tone dùng cùng dấu hình và hiện chi tiết", () => {
    const { container } = render(<StatusChip tone="late" label="Sắp hết hạn" detail="còn 20 ngày" />);
    expect(container.querySelector("svg")!.getAttribute("data-shape")).toBe("half");
    expect(container.firstElementChild).toHaveTextContent("Sắp hết hạn · còn 20 ngày");
  });
});
