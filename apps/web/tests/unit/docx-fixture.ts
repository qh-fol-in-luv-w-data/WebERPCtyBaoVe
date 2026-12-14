import { deflateRawSync } from "node:zlib";

/** Gói zip tối thiểu (không CRC, bộ đọc không kiểm CRC) để test không cần tệp mẫu */
export function zip(files: Record<string, string>, method: 0 | 8 = 8): Buffer {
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
export const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
export const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
export const r = (text: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
export const STYLES = `<w:styles ${W}><w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="u2"><w:name w:val="heading 2"/></w:style></w:styles>`;
export const DOC = `<w:document ${W}><w:body>
${p(r("HỢP ĐỒNG DỊCH VỤ BẢO VỆ"), '<w:pStyle w:val="u1"/>')}
${p(r("Điều 1. Nội dung"), '<w:pStyle w:val="u2"/>')}
${p(r("Bên B cung cấp ") + r("02 bảo vệ", "<w:b/>") + r(" mỗi ca, ") + r("24/24", "<w:i/>") + r(" &amp; trực *liên tục*."))}
${p(r("Mục tiêu A"), "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>")}
${p(r("Cổng chính"), "<w:numPr><w:ilvl w:val=\"1\"/><w:numId w:val=\"1\"/></w:numPr>")}
<w:tbl><w:tr><w:tc>${p(r("Hạng mục"))}</w:tc><w:tc>${p(r("Đơn giá"))}</w:tc></w:tr><w:tr><w:tc>${p(r("Ca ngày"))}</w:tc><w:tc>${p(r("7.500.000 | tháng"))}</w:tc></w:tr></w:tbl>
${p("<w:r><w:drawing/></w:r>" + r("Ký tên"))}
<w:p/>
</w:body></w:document>`;

/** Tệp .docx mẫu đầy đủ (tiêu đề, đậm, danh sách, bảng, một ảnh) */
export function sampleDocx(): Buffer {
  return zip({ "word/document.xml": DOC, "word/styles.xml": STYLES });
}
