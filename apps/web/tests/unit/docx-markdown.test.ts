import { describe, expect, it } from "vitest";
import { DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
import { parseMarkdown, searchKey } from "@/lib/domain/markdown";
import { DOC, STYLES, zip } from "./docx-fixture";

describe("docx → Markdown (Q-H1)", () => {
  it("giữ tiêu đề theo tên kiểu, đậm/nghiêng, danh sách, bảng; báo bỏ ảnh", () => {
    const { markdown, warnings } = docxToMarkdown(zip({ "word/document.xml": DOC, "word/styles.xml": STYLES }));
    expect(markdown).toBe([
      "# HỢP ĐỒNG DỊCH VỤ BẢO VỆ",
      "## Điều 1. Nội dung",
      "Bên B cung cấp **02 bảo vệ** mỗi ca, *24/24* & trực \\*liên tục\\*.",
      "- Mục tiêu A\n  - Cổng chính",
      "| Hạng mục | Đơn giá |\n| --- | --- |\n| Ca ngày | 7.500.000 \\| tháng |",
      "Ký tên",
    ].join("\n\n"));
    expect(warnings).toEqual(["Bỏ qua 1 hình ảnh (xem ở tệp gốc)."]);
  });
  it("đọc được tệp không nén và báo lỗi tệp sai", () => {
    expect(docxToMarkdown(zip({ "word/document.xml": DOC }, 0)).markdown).toContain("Bên B cung cấp");
    expect(() => docxToMarkdown(Buffer.from("không phải zip"))).toThrow(DocxError);
    expect(() => docxToMarkdown(zip({ "a.txt": "x" }))).toThrow("Không tìm thấy nội dung");
  });
  it("Markdown đọc lại thành khối đúng", () => {
    const blocks = parseMarkdown(docxToMarkdown(zip({ "word/document.xml": DOC, "word/styles.xml": STYLES })).markdown);
    expect(blocks.map((b) => b.t)).toEqual(["h", "h", "p", "ul", "table", "p"]);
    expect(blocks[2]).toMatchObject({ content: [{ text: "Bên B cung cấp ", b: false }, { text: "02 bảo vệ", b: true }, { text: " mỗi ca, ", b: false }, { text: "24/24", i: true }, { text: " & trực *liên tục*.", b: false, i: false }] });
    expect(blocks[3]).toMatchObject({ items: [{ level: 0 }, { level: 1 }] });
    expect(blocks[4]).toMatchObject({ rows: [[[{ text: "Ca ngày" }], [{ text: "7.500.000 | tháng" }]]] });
    expect(searchKey("Hợp đồng Đà Nẵng")).toBe("hop dong da nang");
  });
});
