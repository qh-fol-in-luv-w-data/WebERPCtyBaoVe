import { inflateRawSync } from "node:zlib";

/** Chuyển .docx → Markdown không dùng gói ngoài (Q-H1). Chỉ giữ chữ, tiêu đề, đậm/nghiêng, danh sách, bảng. */
export const DOCX_MAX_BYTES = 5 * 1024 * 1024;
const MAX_ENTRY_BYTES = 20 * 1024 * 1024;

export class DocxError extends Error { constructor(message: string) { super(message); this.name = "DocxError"; } }

/** Đọc một file trong gói zip (đủ cho .docx: stored hoặc deflate) */
export function readZipEntry(buf: Buffer, name: string): Buffer | null {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new DocxError("Tệp không phải .docx hợp lệ.");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new DocxError("Tệp .docx bị hỏng.");
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const fnLen = buf.readUInt16LE(p + 28), exLen = buf.readUInt16LE(p + 30), cmLen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const fname = buf.toString("utf8", p + 46, p + 46 + fnLen);
    p += 46 + fnLen + exLen + cmLen;
    if (fname !== name) continue;
    if (usize > MAX_ENTRY_BYTES) throw new DocxError("Nội dung tệp quá lớn.");
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new DocxError("Tệp .docx bị hỏng.");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    if (start + csize > buf.length) throw new DocxError("Tệp .docx bị hỏng.");
    const data = buf.subarray(start, start + csize);
    if (method === 0) return Buffer.from(data);
    if (method === 8) {
      try { return inflateRawSync(data, { maxOutputLength: MAX_ENTRY_BYTES }); }
      catch { throw new DocxError("Tệp .docx bị hỏng hoặc quá lớn."); }
    }
    throw new DocxError("Tệp .docx dùng kiểu nén không hỗ trợ.");
  }
  return null;
}

const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const esc = (s: string) => s.replace(/([\\*_|`])/g, "\\$1");
const on = (rpr: string, tag: string) => new RegExp(`<w:${tag}(?:\\s+w:val="(?!0|false)[^"]*")?\\s*/>`).test(rpr);

function headingStyles(stylesXml: string | null): Map<string, number> {
  const map = new Map<string, number>();
  if (!stylesXml) return map;
  for (const m of stylesXml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const nm = /<w:name w:val="([^"]+)"/.exec(m[2]!)?.[1]?.toLowerCase() ?? "";
    const h = /^heading ([1-6])$/.exec(nm);
    if (h) map.set(m[1]!, Number(h[1]));
    else if (nm === "title") map.set(m[1]!, 1);
  }
  return map;
}

function runsToMd(pXml: string, warn: (w: string) => void): string {
  const parts: { text: string; b: boolean; i: boolean }[] = [];
  for (const r of pXml.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)) {
    const body = r[1]!;
    const rpr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(body)?.[1] ?? "";
    if (/<w:drawing\b|<w:pict\b/.test(body)) warn("image");
    let text = "";
    for (const t of body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) text += t[1] !== undefined ? decode(t[1]) : t[0] === "<w:tab/>" ? " " : "\n";
    if (!text) continue;
    const b = on(rpr, "b"), i = on(rpr, "i");
    const last = parts.at(-1);
    if (last && last.b === b && last.i === i) last.text += text; else parts.push({ text, b, i });
  }
  return parts.map((x) => {
    const lead = /^\s*/.exec(x.text)![0], trail = /\s*$/.exec(x.text)![0], core = x.text.trim();
    if (!core) return x.text;
    const mark = x.b && x.i ? "***" : x.b ? "**" : x.i ? "*" : "";
    return `${lead}${mark}${esc(core)}${mark}${trail}`;
  }).join("");
}

export function docxToMarkdown(buf: Buffer): { markdown: string; warnings: string[] } {
  if (buf.length > DOCX_MAX_BYTES) throw new DocxError("Tệp lớn hơn 5 MB.");
  const doc = readZipEntry(buf, "word/document.xml");
  if (!doc) throw new DocxError("Không tìm thấy nội dung văn bản trong tệp.");
  const styles = headingStyles(readZipEntry(buf, "word/styles.xml")?.toString("utf8") ?? null);
  const xml = doc.toString("utf8");
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? "";
  let images = 0, nested = false;
  const warn = (w: string) => { if (w === "image") images++; };
  const out: string[] = [];
  for (const m of body.matchAll(/<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>|<w:p\b[^>]*\/>|<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)) {
    if (m[1] !== undefined) {
      if (/<w:tbl>/.test(m[1])) nested = true;
      const rows = [...m[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)].map((tr) =>
        [...tr[1]!.matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((tc) =>
          [...tc[1]!.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map((p) => runsToMd(p[1]!, warn).replace(/\n/g, " ").trim()).filter(Boolean).join(" ")));
      if (rows.length === 0) continue;
      const cols = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, k) => r[k] ?? "").join(" | ")} |`;
      out.push([line(rows[0]!), `| ${Array(cols).fill("---").join(" | ")} |`, ...rows.slice(1).map(line)].join("\n"));
      continue;
    }
    const p = m[2] ?? "";
    const text = runsToMd(p, warn).trim();
    if (!text) continue;
    const styleId = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1];
    const level = styleId ? styles.get(styleId) : undefined;
    const ilvl = /<w:numPr>[\s\S]*?<w:ilvl w:val="(\d+)"/.exec(p)?.[1];
    if (level) out.push(`${"#".repeat(Math.min(level, 3))} ${text.replace(/\n/g, " ")}`);
    else if (ilvl !== undefined || /<w:numPr>/.test(p)) out.push(`${"  ".repeat(Number(ilvl ?? 0))}- ${text.replace(/\n/g, " ")}`);
    else out.push(text.replace(/^(#|\d+\.|- )/, "\\$1"));
  }
  const warnings: string[] = [];
  if (images) warnings.push(`Bỏ qua ${images} hình ảnh (xem ở tệp gốc).`);
  if (nested) warnings.push("Có bảng lồng trong bảng: phần lồng có thể hiển thị chưa đúng.");
  const isList = (s: string) => /^( {2})*- /.test(s);
  let markdown = "";
  for (let idx = 0; idx < out.length; idx++) {
    const part = out[idx]!;
    if (idx > 0) markdown += isList(part) && isList(out[idx - 1]!) ? "\n" : "\n\n";
    markdown += part;
  }
  return { markdown, warnings };
}
