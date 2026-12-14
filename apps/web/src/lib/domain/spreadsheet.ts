import { DocxError, readZipEntry } from "./docx-markdown";
import { buildZipWithCrc, escapeXml } from "./ooxml";

export class SpreadsheetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpreadsheetError";
  }
}

const decodeXml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

function countOutsideQuotes(line: string, sep: string): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
    } else if (!inQuotes && ch === sep) {
      count++;
    }
  }
  return count;
}

/** Đọc CSV (UTF-8, tự nhận dấu phẩy hoặc chấm phẩy, hỗ trợ ngoặc kép & xuống dòng trong ô) */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r\n|\n|\r/, 1)[0] ?? "";
  const sep = countOutsideQuotes(firstLine, ";") > countOutsideQuotes(firstLine, ",") ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function colRefToIndex(ref: string): number {
  const letters = /^([A-Z]+)\d+$/i.exec(ref)?.[1]?.toUpperCase();
  if (!letters) return -1;
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function indexToColLetters(idx: number): string {
  let n = idx + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function parseSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  for (const si of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    let val = "";
    for (const t of si[1]!.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) val += decodeXml(t[1]!);
    strings.push(val);
  }
  return strings;
}

/** Đọc bảng tính `.xlsx` (sheet đầu tiên) không dùng gói ngoài */
export function parseXlsxRows(buf: Buffer): string[][] {
  let sharedEntry: Buffer | null;
  let sheetEntry: Buffer | null;
  try {
    sharedEntry = readZipEntry(buf, "xl/sharedStrings.xml");
    sheetEntry = readZipEntry(buf, "xl/worksheets/sheet1.xml");
  } catch (e) {
    if (e instanceof DocxError) throw new SpreadsheetError("Tệp không phải .xlsx hợp lệ.");
    throw e;
  }
  if (!sheetEntry) throw new SpreadsheetError("Không tìm thấy sheet1.xml trong tệp Excel.");

  const shared = parseSharedStrings(sharedEntry?.toString("utf8") ?? null);
  const sheetXml = sheetEntry.toString("utf8");
  const rows: string[][] = [];

  for (const rMatch of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    let cursor = 0;
    for (const cMatch of rMatch[1]!.matchAll(/<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cMatch[1]!;
      const body = cMatch[2] ?? "";
      const ref = /\br="([^"]+)"/.exec(attrs)?.[1];
      const tAttr = /\bt="([^"]+)"/.exec(attrs)?.[1];
      const idx = ref ? colRefToIndex(ref) : cursor;
      const col = idx >= 0 ? idx : cursor;
      cursor = col + 1;

      let value = "";
      if (tAttr === "inlineStr") {
        for (const t of body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) value += decodeXml(t[1]!);
      } else {
        const vText = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
        if (tAttr === "s") value = shared[Number(vText)] ?? "";
        else if (tAttr === "b") value = vText === "1" ? "TRUE" : "FALSE";
        else value = decodeXml(vText);
      }
      row[col] = value;
    }
    if (row.some((c) => (c ?? "").trim() !== "")) {
      for (let i = 0; i < row.length; i++) row[i] = row[i] ?? "";
      rows.push(row);
    }
  }
  return rows;
}

const XLSX_CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

const XLSX_ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

const XLSX_WB_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

/** Đóng gói mảng 2 chiều thành tệp `.xlsx` hợp lệ chuẩn OOXML */
export function buildValidXlsx(sheetName: string, rows: readonly (readonly string[])[]): Buffer {
  const safeSheet = escapeXml(sheetName.slice(0, 31) || "NhanSu");
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const sheetRows = rows
    .map((cells, rIdx) => {
      const rNum = rIdx + 1;
      const cellXml = cells
        .map((val, cIdx) => {
          const ref = `${indexToColLetters(cIdx)}${rNum}`;
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rNum}">${cellXml}</row>`;
    })
    .join("\n");

  const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
${sheetRows}
  </sheetData>
</worksheet>`;

  return buildZipWithCrc({
    "[Content_Types].xml": XLSX_CONTENT_TYPES,
    "_rels/.rels": XLSX_ROOT_RELS,
    "xl/_rels/workbook.xml.rels": XLSX_WB_RELS,
    "xl/workbook.xml": workbookXml,
    "xl/worksheets/sheet1.xml": worksheetXml,
  });
}
