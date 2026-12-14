import { deflateRawSync } from "node:zlib";
import type { ProfileSheet } from "@/lib/data/profiles";
import { formatDate } from "./format";
import { parseMarkdown, type Inline } from "./markdown";
import type { ISODate } from "./types";

export type DocxRun = { text: string; bold?: boolean; italic?: boolean };
export type DocxBlock =
  | { type: "h"; level: 1 | 2 | 3; text: string }
  | { type: "p"; runs: DocxRun[] }
  | { type: "bullet"; text: string; level?: number }
  | { type: "table"; head: string[]; rows: string[][] };

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipWithCrc(entries: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(entries)) {
    const raw = Buffer.from(content, "utf8");
    const compressed = deflateRawSync(raw);
    const fn = Buffer.from(name, "utf8");
    const crc = crc32(raw);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(compressed.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(fn.length, 26);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(compressed.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(fn.length, 28);
    ch.writeUInt32LE(offset, 42);

    locals.push(lh, fn, compressed);
    centrals.push(ch, fn);
    offset += 30 + fn.length + compressed.length;
  }

  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

export const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const xmlRun = (run: DocxRun) => {
  const rpr = `${run.bold ? "<w:b/>" : ""}${run.italic ? "<w:i/>" : ""}`;
  return `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${escapeXml(run.text)}</w:t></w:r>`;
};

const xmlPara = (runs: DocxRun[], ppr = "") =>
  `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${runs.map(xmlRun).join("")}</w:p>`;

const xmlTable = (head: string[], rows: string[][]) => {
  const tr = (cells: string[], bold = false) =>
    `<w:tr>${cells.map((c) => `<w:tc>${xmlPara([{ text: c, bold }])}</w:tc>`).join("")}</w:tr>`;
  return `<w:tbl>${tr(head, true)}${rows.map((r) => tr(r)).join("")}</w:tbl>`;
};

const CONTENT_TYPES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

const ROOT_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOC_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/></w:style>
</w:styles>`;

/** Tạo tệp .docx hợp lệ chuẩn OOXML (mở được bằng Word/Pages/LibreOffice và docxToMarkdown) */
export function buildValidDocx(blocks: DocxBlock[]): Buffer {
  const body = blocks
    .map((b) => {
      switch (b.type) {
        case "h":
          return xmlPara([{ text: b.text, bold: true }], `<w:pStyle w:val="Heading${b.level}"/>`);
        case "p":
          return xmlPara(b.runs);
        case "bullet":
          return xmlPara(
            [{ text: b.text }],
            `<w:numPr><w:ilvl w:val="${b.level ?? 0}"/><w:numId w:val="1"/></w:numPr>`,
          );
        case "table":
          return xmlTable(b.head, b.rows);
      }
    })
    .join("\n");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
${body}
  </w:body>
</w:document>`;

  return buildZipWithCrc({
    "[Content_Types].xml": CONTENT_TYPES_XML,
    "_rels/.rels": ROOT_RELS_XML,
    "word/_rels/document.xml.rels": DOC_RELS_XML,
    "word/styles.xml": STYLES_XML,
    "word/document.xml": documentXml,
  });
}

const inlinePlain = (items: readonly Inline[]) =>
  items.map((x) => ("br" in x ? " " : x.text)).join("").trim();

function inlineToRuns(items: readonly Inline[]): DocxRun[] {
  const runs: DocxRun[] = [];
  for (const item of items) {
    if ("br" in item) {
      runs.push({ text: " " });
      continue;
    }
    runs.push({ text: item.text, bold: item.b || undefined, italic: item.i || undefined });
  }
  return runs.length > 0 ? runs : [{ text: "" }];
}

/** Chuyển nội dung Markdown hợp đồng thành tệp Word `.docx` chuẩn OOXML */
export function markdownToDocx(markdown: string): Buffer {
  const mdBlocks = parseMarkdown(markdown);
  const blocks: DocxBlock[] = [];
  for (const b of mdBlocks) {
    switch (b.t) {
      case "h":
        blocks.push({ type: "h", level: b.level, text: inlinePlain(b.content) });
        break;
      case "p":
        blocks.push({ type: "p", runs: inlineToRuns(b.content) });
        break;
      case "ul":
        for (const it of b.items) blocks.push({ type: "bullet", text: inlinePlain(it.content), level: it.level });
        break;
      case "ol": {
        let num = 0;
        for (const it of b.items) {
          if (it.level === 0) num += 1;
          blocks.push({
            type: "p",
            runs: [{ text: `${"  ".repeat(it.level)}${it.level === 0 ? `${num}.` : "-"} ` }, ...inlineToRuns(it.content)],
          });
        }
        break;
      }
      case "hr":
        blocks.push({ type: "p", runs: [{ text: "────────────────────────────────────────" }] });
        break;
      case "table":
        blocks.push({
          type: "table",
          head: b.head.map((c) => inlinePlain(c)),
          rows: b.rows.map((r) => r.map((c) => inlinePlain(c))),
        });
        break;
    }
  }
  return buildValidDocx(blocks);
}

/** Xuất danh sách phiếu lý lịch nhân sự (1 hoặc nhiều người) sang tệp Word `.docx` */
export function profileSheetsToDocx(
  sheets: readonly ProfileSheet[],
  opts: { companyName: string; preparedBy: string; today: ISODate; hiddenGroups: readonly string[]; showIdNumber: boolean },
): Buffer {
  const hidden = new Set(opts.hiddenGroups);
  const visible = (k: string) => !hidden.has(k);
  const blocks: DocxBlock[] = [];

  sheets.forEach((s, idx) => {
    if (idx > 0) blocks.push({ type: "p", runs: [{ text: "════════════════════════════════════════" }] });
    blocks.push(
      { type: "p", runs: [{ text: opts.companyName.toUpperCase(), bold: true }] },
      { type: "h", level: 1, text: `LÝ LỊCH TRÍCH NGANG – ${s.fullName} (${s.code})` },
    );

    if (visible("personal")) {
      blocks.push({ type: "h", level: 2, text: "1. Thông tin cá nhân" });
      const rows = [
        ["Họ và tên", s.fullName, "Mã nhân viên", s.code],
        ["Giới tính", s.genderLabel, "Ngày sinh", formatDate(s.dob)],
        ["Quê quán", s.hometown, "Chức danh", s.jobTitle],
        ["Chi nhánh", s.branchName, "Nơi ở hiện tại", s.currentAddress],
      ];
      if (opts.showIdNumber) rows.push(["Số CCCD", s.idNumber, "", ""]);
      blocks.push({ type: "table", head: ["Chỉ tiêu", "Thông tin", "Chỉ tiêu", "Thông tin"], rows });
    }

    if (visible("qualifications")) {
      blocks.push(
        { type: "h", level: 2, text: "2. Trình độ, bằng cấp, chứng chỉ" },
        { type: "p", runs: [{ text: `Học vấn: ${s.educationLabel}${s.professionalLevel ? ` · Chuyên môn: ${s.professionalLevel}` : ""}` }] },
      );
      if (s.qualifications.length === 0) blocks.push({ type: "p", runs: [{ text: "Không có." }] });
      else {
        for (const q of s.qualifications) {
          blocks.push({
            type: "bullet",
            text: `${q.name}${q.docNo ? ` – số ${q.docNo}` : ""}, ${q.issuer}, cấp ${formatDate(q.issueDate)}${q.expiryDate ? `, hết hạn ${formatDate(q.expiryDate)}` : ""}`,
          });
        }
      }
    }

    if (visible("training")) {
      blocks.push({ type: "h", level: 2, text: "3. Các khóa đào tạo đã tham gia" });
      if (s.training.length === 0) blocks.push({ type: "p", runs: [{ text: "Không có." }] });
      else {
        for (const t of s.training) {
          blocks.push({
            type: "bullet",
            text: `${t.courseName} – hoàn thành ${formatDate(t.completedAt)}${t.score !== null ? `, điểm ${t.score}` : ""} (${t.passed ? "Đạt" : "Chưa đạt"})`,
          });
        }
      }
    }

    if (visible("tenure")) {
      blocks.push(
        { type: "h", level: 2, text: "4. Thâm niên" },
        { type: "p", runs: [{ text: `${s.tenure} (vào làm ${formatDate(s.hireDate)})` }] },
      );
    }

    if (visible("sites")) {
      blocks.push({ type: "h", level: 2, text: "5. Các mục tiêu đã làm" });
      if (s.sites.length === 0) blocks.push({ type: "p", runs: [{ text: "Không có." }] });
      else {
        for (const x of s.sites) {
          blocks.push({
            type: "bullet",
            text: `${formatDate(x.from)} – ${x.to ? formatDate(x.to) : "nay"}: ${x.siteName} (${x.customerName}), ${x.address} – ${x.role}`,
          });
        }
      }
    }

    if (visible("rewards")) {
      blocks.push({ type: "h", level: 2, text: "6. Khen thưởng" });
      if (s.rewards.length === 0) blocks.push({ type: "p", runs: [{ text: "Không có." }] });
      else {
        for (const r of s.rewards) {
          blocks.push({ type: "bullet", text: `${formatDate(r.date)} – ${r.title}: ${r.description}${r.decisionNo ? ` (QĐ ${r.decisionNo})` : ""}` });
        }
      }
    }

    if (visible("disciplines")) {
      blocks.push({ type: "h", level: 2, text: "7. Kỷ luật" });
      if (s.disciplines.length === 0) blocks.push({ type: "p", runs: [{ text: "Không có." }] });
      else {
        for (const r of s.disciplines) {
          blocks.push({ type: "bullet", text: `${formatDate(r.date)} – ${r.title}: ${r.description}${r.decisionNo ? ` (QĐ ${r.decisionNo})` : ""}` });
        }
      }
    }

    blocks.push(
      { type: "h", level: 2, text: "Xác nhận của Công ty" },
      { type: "p", runs: [{ text: `Người lập: ${opts.preparedBy} · Ngày lập: ${formatDate(opts.today)}` }] },
    );
  });

  return buildValidDocx(blocks);
}
