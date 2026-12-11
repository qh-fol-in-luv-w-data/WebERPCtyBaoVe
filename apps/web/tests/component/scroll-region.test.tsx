// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Table, TableBody, TableCaption, TableCell, TableRow } from "@/components/ui/table";

function setWidths(scroll: number, client: number) {
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: () => scroll });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => client });
}
afterEach(() => { delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth; delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth; });

const sample = (label?: string) => (
  <Table regionLabel={label}>
    {!label && <TableCaption className="sr-only">Sổ thử</TableCaption>}
    <TableBody><TableRow><TableCell>a</TableCell></TableRow></TableBody>
  </Table>
);

describe("ScrollRegion trong Table", () => {
  it("bảng tràn: một region có tên, đúng một điểm dừng Tab", () => {
    setWidths(900, 300);
    const { container } = render(sample("Danh sách thử"));
    const region = screen.getByRole("region", { name: "Danh sách thử" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(container.querySelectorAll("[tabindex]")).toHaveLength(1);
  });
  it("tên lấy từ caption khi không có nhãn", () => {
    setWidths(900, 300);
    render(sample());
    expect(screen.getByRole("region", { name: "Sổ thử" })).toHaveAttribute("tabindex", "0");
  });
  // Review cuối S8 (1c T7): không nhãn, không caption vẫn phải focus được khi tràn – dùng tên chung
  it("bảng tràn không nhãn, không caption: region tên chung \"Vùng cuộn bảng\", vẫn một điểm dừng Tab", () => {
    setWidths(900, 300);
    const { container } = render(<Table><TableBody><TableRow><TableCell>a</TableCell></TableRow></TableBody></Table>);
    expect(screen.getByRole("region", { name: "Vùng cuộn bảng" })).toHaveAttribute("tabindex", "0");
    expect(container.querySelectorAll("[tabindex]")).toHaveLength(1);
  });
  it("bảng vừa khung: không điểm dừng Tab, không role region", () => {
    setWidths(300, 300);
    const { container } = render(sample("Danh sách thử"));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(container.querySelectorAll("[tabindex]")).toHaveLength(0);
  });
});
