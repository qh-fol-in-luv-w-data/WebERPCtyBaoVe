// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META } from "@/components/patterns/status-config";

describe("StatusChip", () => {
  it.each(Object.entries(SLOT_STATUS_META))("%s có nhãn chữ và icon ẩn với trình đọc màn hình", (status, meta) => {
    const { container } = render(<StatusChip status={status as keyof typeof SLOT_STATUS_META} />);
    expect(screen.getByText(meta.label)).toBeInTheDocument();
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
  it("không an toàn có nền gạch chéo", () => {
    const { container } = render(<StatusChip status="unsafe" />);
    expect(container.firstElementChild?.className).toContain("hatch");
  });
});
