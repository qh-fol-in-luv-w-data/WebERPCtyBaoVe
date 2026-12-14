import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
import { parseMarkdown, searchKey } from "@/lib/domain/markdown";

/** Gói zip tối thiểu (không CRC, bộ đọc không kiểm CRC) để test không cần tệp mẫu */
function zip(files: Record<string, string>, method: 0 | 8 = 8): Buffer {
  const locals: Buffer[] = [], centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, "utf8"), data = method === 8 ? deflateRawSync(raw) : raw, fn = Buffer.from(name, "utf8");
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(fn.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(fn.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, fn, data); centrals.push(ch, fn);
    offset += 30 + fn.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
const r = (text: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const STYLES = `<w:styles ${W}><w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="u2"><w:name w:val="heading 2"/></w:style></w:styles>`;
const DOC = `<w:document ${W}><w:body>
${p(r("HỢP ĐỒNG DỊCH VỤ BẢO VỆ"), '<w:pStyle w:val="u1"/>')}
${p(r("Điều 1. Nội dung"), '<w:pStyle w:val="u2"/>')}
${p(r("Bên B cung cấp ") + r("02 bảo vệ", "<w:b/>") + r(" mỗi ca, ") + r("24/24", "<w:i/>") + r(" &amp; trực *liên tục*."))}
${p(r("Mục tiêu A"), "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>")}
${p(r("Cổng chính"), "<w:numPr><w:ilvl w:val=\"1\"/><w:numId w:val=\"1\"/></w:numPr>")}
<w:tbl><w:tr><w:tc>${p(r("Hạng mục"))}</w:tc><w:tc>${p(r("Đơn giá"))}</w:tc></w:tr><w:tr><w:tc>${p(r("Ca ngày"))}</w:tc><w:tc>${p(r("7.500.000 | tháng"))}</w:tc></w:tr></w:tbl>
${p("<w:r><w:drawing/></w:r>" + r("Ký tên"))}
<w:p/>
</w:body></w:document>`;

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
