// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PanelBoundary } from "@/components/patterns/panel-boundary";

function Boom(): never { throw new Error("hỏng"); }
afterEach(() => vi.restoreAllMocks());

describe("PanelBoundary (review cuối I5)", () => {
  it("lỗi trong một phần: hiện vùng lỗi tiếng Việt + nút Thử lại, phần bên cạnh vẫn hiển thị", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<>
      <PanelBoundary title="Ngoại lệ hôm nay"><Boom /></PanelBoundary>
      <PanelBoundary title="Chứng chỉ"><p>Phần chứng chỉ</p></PanelBoundary>
    </>);
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được phần “Ngoại lệ hôm nay”");
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByText("Phần chứng chỉ")).toBeInTheDocument();
  });
});
