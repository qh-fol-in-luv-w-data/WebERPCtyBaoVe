// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownView } from "@/components/contract/markdown-view";

const MD = [
  "# HỢP ĐỒNG DỊCH VỤ",
  "## Điều 1. Nội dung",
  "Bên B cung cấp **02 bảo vệ** mỗi ca, *24/24*.",
  "- Mục tiêu A\n  - Cổng chính\n- Mục tiêu B",
  "| Hạng mục | Đơn giá |\n| --- | --- |\n| Ca ngày | 7.500.000 |",
  "<script>alert(1)</script>",
].join("\n\n");

describe("MarkdownView", () => {
  it("vẽ tiêu đề, đậm, nghiêng, danh sách lồng, bảng", () => {
    render(<MarkdownView markdown={MD} />);
    expect(screen.getByRole("heading", { level: 2, name: "HỢP ĐỒNG DỊCH VỤ" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Điều 1. Nội dung" })).toBeTruthy();
    expect(screen.getByText("02 bảo vệ").tagName).toBe("STRONG");
    expect(screen.getByText("24/24").tagName).toBe("EM");
    const lists = screen.getAllByRole("list");
    expect(lists).toHaveLength(2);
    expect(lists[0]!.contains(lists[1]!)).toBe(true);
    expect(screen.getByRole("columnheader", { name: "Đơn giá" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "7.500.000" })).toBeTruthy();
  });

  it("thẻ <script> trong nội dung hiện như chữ, không có dangerouslySetInnerHTML", () => {
    const { container } = render(<MarkdownView markdown={MD} />);
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
    const src = readFileSync("src/components/contract/markdown-view.tsx", "utf8");
    expect(src).not.toContain("dangerouslySetInnerHTML");
  });
});
