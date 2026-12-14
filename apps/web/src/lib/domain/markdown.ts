/** Đọc Markdown do docxToMarkdown hoặc fillTemplate sinh ra, thành khối để React vẽ (không dùng dangerouslySetInnerHTML). */
export type Inline = { text: string; b: boolean; i: boolean } | { br: true };
export type MdBlock =
  | { t: "h"; level: 1 | 2 | 3; content: Inline[] }
  | { t: "p"; content: Inline[] }
  | { t: "ul"; items: { level: number; content: Inline[] }[] }
  | { t: "ol"; items: { level: number; content: Inline[] }[] }
  | { t: "hr" }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

const WORD_CHAR = /[\p{L}\p{N}_]/u;

function hasClosingUnderscore(s: string, from: number): boolean {
  for (let j = from; j < s.length; j++) {
    const ch = s[j]!;
    if (ch === "\n") return false;
    if (ch === "\\" && j + 1 < s.length) { j++; continue; }
    if (ch === "_" && s[j - 1] !== " " && (j + 1 >= s.length || !WORD_CHAR.test(s[j + 1]!))) return true;
  }
  return false;
}

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let b = false, iMark: "*" | "_" | null = null, buf = "";
  const flush = () => { if (buf) { out.push({ text: buf, b, i: iMark !== null }); buf = ""; } };
  for (let k = 0; k < s.length; k++) {
    const c = s[k]!;
    if (c === "\\" && k + 1 < s.length) { buf += s[++k]; continue; }
    if (c === "\n") { flush(); iMark = null; out.push({ br: true }); continue; }
    if (c === "*") {
      const n = s.startsWith("***", k) ? 3 : s.startsWith("**", k) ? 2 : 1;
      flush();
      if (n === 3) { b = !b; iMark = iMark === "*" ? null : "*"; }
      else if (n === 2) b = !b;
      else iMark = iMark === "*" ? null : "*";
      k += n - 1;
      continue;
    }
    if (c === "_") {
      if (iMark === "_" && (k + 1 >= s.length || !WORD_CHAR.test(s[k + 1]!))) {
        flush(); iMark = null; continue;
      }
      if (iMark === null && (k === 0 || !WORD_CHAR.test(s[k - 1]!)) && k + 1 < s.length && s[k + 1] !== " " && hasClosingUnderscore(s, k + 1)) {
        flush(); iMark = "_"; continue;
      }
    }
    buf += c;
  }
  flush();
  return out;
}

const splitRow = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim());

export function parseMarkdown(md: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  for (const chunk of md.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");
    if (lines.length === 0) continue;
    const first = lines[0]!;
    if (lines.length === 1 && /^-{3,}$/.test(first.trim())) { blocks.push({ t: "hr" }); continue; }
    const h = /^(#{1,3}) (.*)$/.exec(first);
    if (h && lines.length === 1) { blocks.push({ t: "h", level: h[1]!.length as 1 | 2 | 3, content: parseInline(h[2]!) }); continue; }
    if (lines.every((l) => /^( {2})*- /.test(l))) {
      blocks.push({ t: "ul", items: lines.map((l) => ({ level: (/^ */.exec(l)![0].length) / 2, content: parseInline(l.trim().slice(2)) })) });
      continue;
    }
    if (lines.every((l) => /^( {2})*\d+\.\s+/.test(l))) {
      blocks.push({ t: "ol", items: lines.map((l) => ({ level: (/^ */.exec(l)![0].length) / 2, content: parseInline(l.trim().replace(/^\d+\.\s+/, "")) })) });
      continue;
    }
    if (lines.length >= 2 && first.trim().startsWith("|") && /^\|?\s*-{3,}/.test(lines[1]!.trim())) {
      blocks.push({ t: "table", head: splitRow(first).map(parseInline), rows: lines.slice(2).map((l) => splitRow(l).map(parseInline)) });
      continue;
    }
    blocks.push({ t: "p", content: parseInline(lines.join("\n")) });
  }
  return blocks;
}

/** Bỏ dấu, viết thường để tìm kiếm trong kho hợp đồng */
export function searchKey(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}
