// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScrollRegion } from "@/components/ui/scroll-region";

const props = ["scrollWidth", "clientWidth", "scrollHeight", "clientHeight"] as const;
function setBox(box: Record<(typeof props)[number], number>) {
  for (const p of props) Object.defineProperty(HTMLElement.prototype, p, { configurable: true, get: () => box[p] });
}
afterEach(() => { for (const p of props) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[p]; });

describe("ScrollRegion cuộn dọc", () => {
  it("tràn dọc trong khung có max-height: thành region có tên, một điểm dừng Tab", () => {
    setBox({ scrollWidth: 300, clientWidth: 300, scrollHeight: 900, clientHeight: 400 });
    const { container } = render(<ScrollRegion label="Danh sách thử" className="max-h-[400px]"><table><tbody><tr><td>a</td></tr></tbody></table></ScrollRegion>);
    expect(screen.getByRole("region", { name: "Danh sách thử" })).toHaveAttribute("tabindex", "0");
    expect(container.querySelectorAll("[tabindex]")).toHaveLength(1);
  });
  it("không tràn chiều nào: không role region", () => {
    setBox({ scrollWidth: 300, clientWidth: 300, scrollHeight: 400, clientHeight: 400 });
    render(<ScrollRegion label="Danh sách thử"><p>a</p></ScrollRegion>);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
  it.each([
    ["ngang", { scrollWidth: 301, clientWidth: 300, scrollHeight: 400, clientHeight: 400 }],
    ["dọc", { scrollWidth: 300, clientWidth: 300, scrollHeight: 401, clientHeight: 400 }],
  ])("lệch 1px theo chiều %s (làm tròn subpixel): không tính là tràn", (_, box) => {
    setBox(box);
    render(<ScrollRegion label="Danh sách thử"><p>a</p></ScrollRegion>);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
