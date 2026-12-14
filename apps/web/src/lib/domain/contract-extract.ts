import { formatDate, formatVnd } from "./format";
import { isRealDate } from "./time";
import type { ISODate } from "./types";

export interface ExtractedContract {
  contractTypeHint: "service" | "labor" | null;
  contractNo: string | null;
  title: string | null;
  signedDate: ISODate | null;
  effectiveFrom: ISODate | null;
  effectiveTo: ISODate | null;
  valueVnd: number | null;
  partyName: string | null;
  taxCode: string | null;
  idNumber: string | null;
  laborTypeHint: "indefinite" | "definite" | "probation" | null;
  fieldsFound: { key: string; label: string; value: string }[];
}

const stripMd = (s: string) => s.replace(/\\([\\*_|`])/g, "$1").replace(/[*_#`]/g, "").trim();
const hasPlaceholder = (s: string) => s.includes("{{") || s.includes("}}");

function toIso(d: number, m: number, y: number): ISODate | null {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isRealDate(iso) ? iso : null;
}

const DATE_NUM_RE = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/;
const DATE_TEXT_RE = /ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/i;
const ANY_DATE_SRC = String.raw`(?:ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}|\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4})`;

function parseDateSnippet(snippet: string): ISODate | null {
  if (hasPlaceholder(snippet)) return null;
  const textMatch = DATE_TEXT_RE.exec(snippet);
  if (textMatch) return toIso(Number(textMatch[1]), Number(textMatch[2]), Number(textMatch[3]));
  const numMatch = DATE_NUM_RE.exec(snippet);
  if (numMatch) return toIso(Number(numMatch[1]), Number(numMatch[2]), Number(numMatch[3]));
  return null;
}

function parseVndAmount(line: string): number | null {
  if (hasPlaceholder(line)) return null;
  const scaled = /(\d[\d.,]*)\s*(tỷ|ty|triệu|trieu)(?:\s*(?:đồng|vnđ|vnd|đ|₫))?(?!\p{L})/iu.exec(line);
  if (scaled) {
    const raw = scaled[1]!.replace(/\./g, "").replace(",", ".");
    const num = Number(raw);
    const unit = scaled[2]!.toLowerCase().startsWith("tỷ") || scaled[2]!.toLowerCase().startsWith("ty") ? 1_000_000_000 : 1_000_000;
    const rounded = Math.round(num * unit);
    if (Number.isFinite(rounded) && rounded >= 1_000) return rounded;
  }
  const currency = /(\d{1,3}(?:[.,]\d{3})+|\d{5,})\s*(?:đồng|vnđ|vnd|đ|₫)(?!\p{L})/iu.exec(line);
  if (currency) {
    const digits = currency[1]!.replace(/[.,]/g, "");
    const num = Number(digits);
    if (Number.isSafeInteger(num) && num >= 1_000 && num <= 9_999_999_999_999) return num;
  }
  return null;
}

const GENERIC_PARTY_LABELS = new Set([
  "khách hàng",
  "bên thuê",
  "bên thuê dịch vụ",
  "bên thuê dịch vụ bảo vệ",
  "người lao động",
  "người sử dụng lao động",
  "công ty dịch vụ bảo vệ",
  "bên cung cấp dịch vụ",
  "bên cung cấp dịch vụ bảo vệ",
  "bên cung cấp dịch vụ bảo vệ chuyên nghiệp",
]);

function cleanPartyName(raw: string): string | null {
  let s = raw.replace(/\s*\(gọi tắt[^)]*\)\s*/gi, "").replace(/\s*[-–,;:]\s*Mã số thuế.*/i, "").replace(/\s*[-–,;:]\s*MST.*/i, "").replace(/\s*[-–,;:]\s*CCCD.*/i, "").trim();
  s = s.replace(/[.:;,]+$/, "").trim();
  if (!s || s.length < 3 || hasPlaceholder(s)) return null;
  if (GENERIC_PARTY_LABELS.has(s.toLowerCase())) return null;
  return s.length > 140 ? `${s.slice(0, 137)}…` : s;
}

/** Tự trích xuất số HĐ, ngày ký, hiệu lực, giá trị, MST/CCCD và tên bên liên quan từ nội dung hợp đồng Markdown. */
export function extractContractMetadata(markdown: string, fileName?: string): ExtractedContract {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  const plainLines = lines.map((l) => (l.startsWith("|") ? l.replace(/^\||\|$/g, "").replace(/\|/g, " · ") : l)).map(stripMd);
  const fullPlain = plainLines.join("\n");
  const lower = fullPlain.toLowerCase();

  const contractTypeHint: "service" | "labor" | null =
    /\bhợp đồng lao động\b|\bhđlđ\b|\bngười lao động\b/.test(lower) ? "labor"
      : /\bhợp đồng dịch vụ\b|\bhđdv\b|\bdịch vụ bảo vệ\b|\bbên thuê\b/.test(lower) ? "service"
        : null;

  const laborTypeHint: ExtractedContract["laborTypeHint"] =
    contractTypeHint === "labor"
      ? (/không xác định thời hạn/.test(lower) ? "indefinite" : /thử việc/.test(lower) ? "probation" : /xác định thời hạn/.test(lower) ? "definite" : null)
      : null;

  let contractNo: string | null = null;
  for (const l of plainLines) {
    const m = /(?:^|\b)Số(?:\s+hợp\s+đồng|\s+HĐ)?\s*[:.]\s*([0-9A-Za-zÀ-ỹ][0-9A-Za-zÀ-ỹ./_-]{1,39})/.exec(l);
    if (m && !hasPlaceholder(m[1]!) && /\d/.test(m[1]!)) {
      contractNo = m[1]!.replace(/[.,;:]+$/, "");
      break;
    }
  }

  let title: string | null = null;
  for (const raw of lines) {
    const h = /^#{1,3}\s+(.+)$/.exec(raw);
    if (!h) continue;
    const text = stripMd(h[1]!);
    if (!text || hasPlaceholder(text)) continue;
    if (/cộng hòa xã hội|độc lập\s*[-–]\s*tự do/i.test(text)) continue;
    title = text;
    break;
  }
  if (!title && fileName) {
    const base = fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
    if (base.length >= 5) title = base;
  }

  let signedDate: ISODate | null = null;
  for (const l of plainLines) {
    const m = new RegExp(`(?:hôm nay,\\s*|ngày ký\\s*[:.]?\\s*|lập\\s+(?:vào\\s+)?)?(${ANY_DATE_SRC})`, "i").exec(l);
    if (m && /(?:hôm nay|ngày ký|lập\s)/i.test(l)) {
      const parsed = parseDateSnippet(m[1]!);
      if (parsed) { signedDate = parsed; break; }
    }
  }

  let effectiveFrom: ISODate | null = null;
  let effectiveTo: ISODate | null = null;
  for (const l of plainLines) {
    const range = new RegExp(`(?:từ|kể từ|hiệu lực từ)\\s*(?:ngày\\s*)?(${ANY_DATE_SRC})\\s*(?:đến|tới|đến hết)\\s*(?:ngày\\s*)?(${ANY_DATE_SRC})`, "i").exec(l);
    if (range) {
      const d1 = parseDateSnippet(range[1]!), d2 = parseDateSnippet(range[2]!);
      if (d1) effectiveFrom ??= d1;
      if (d2) effectiveTo ??= d2;
      if (effectiveFrom) break;
    }
  }
  if (!effectiveFrom) {
    for (const l of plainLines) {
      const m = new RegExp(`(?:có\\s+)?hiệu lực\\s*(?:kể\\s*)?từ\\s*(?:ngày\\s*)?(${ANY_DATE_SRC})`, "i").exec(l);
      if (m) { effectiveFrom = parseDateSnippet(m[1]!); if (effectiveFrom) break; }
    }
  }
  if (!effectiveTo) {
    for (const l of plainLines) {
      const m = new RegExp(`(?:hết hạn|hết hiệu lực|kết thúc|đến ngày)\\s*(?:vào\\s*)?(?:ngày\\s*)?(${ANY_DATE_SRC})`, "i").exec(l);
      if (m) { effectiveTo = parseDateSnippet(m[1]!); if (effectiveTo) break; }
    }
  }

  let valueVnd: number | null = null;
  const valuePatterns = [
    /tổng giá trị|giá trị hợp đồng|giá trị hđ|tổng cộng/i,
    /phí dịch vụ|giá trị thanh toán|thành tiền/i,
    /giá trị/i,
  ];
  for (const pat of valuePatterns) {
    for (const l of plainLines) {
      if (!pat.test(l)) continue;
      const amt = parseVndAmount(l);
      if (amt !== null) { valueVnd = amt; break; }
    }
    if (valueVnd !== null) break;
  }

  let taxCode: string | null = null;
  const taxMatch = /(?:Mã số thuế|MST)\s*[:.]?\s*([0-9]{10}(?:-[0-9]{3})?)/.exec(fullPlain);
  if (taxMatch && !hasPlaceholder(taxMatch[1]!)) taxCode = taxMatch[1]!;

  let idNumber: string | null = null;
  const idMatch = /(?:Số\s*)?(?:CCCD|CMND|Căn cước công dân)\s*[:.]?\s*(\d{9,12})/.exec(fullPlain);
  if (idMatch && !hasPlaceholder(idMatch[1]!)) idNumber = idMatch[1]!;

  let partyName: string | null = null;
  let section: "party_a" | "party_b" | "other" = "other";
  for (const rawLine of plainLines) {
    const l = rawLine.replace(/^[-•*]\s+/, "").trim();
    if (/^Bên A\b/i.test(l) || /^Người sử dụng lao động\b/i.test(l)) section = "party_a";
    else if (/^Bên B\b/i.test(l) || /^Người lao động\b/i.test(l)) section = "party_b";
    else if (/^Điều\s+\d+/i.test(l)) section = "other";

    const m = contractTypeHint === "labor"
      ? (/(?:Người lao động|Họ và tên|Họ tên|Ông\/Bà|Ông|Bà)\s*[:.]\s*(.+)$/i.exec(l)
        ?? (section === "party_b" ? /(?:Tên)\s*[:.]\s*(.+)$/i.exec(l) : null))
      : (/(?:Bên A|Bên thuê(?:\s+dịch vụ)?|Khách hàng)\s*[:.]\s*(.+)$/i.exec(l)
        ?? (section === "party_a" ? /(?:Tên doanh nghiệp\/Tổ chức|Tên doanh nghiệp|Tên đơn vị|Tên)\s*[:.]\s*(.+)$/i.exec(l) : null));
    if (m) {
      const cleaned = cleanPartyName(m[1]!);
      if (cleaned) { partyName = cleaned; break; }
    }
  }

  const fieldsFound: { key: string; label: string; value: string }[] = [];
  if (contractNo) fieldsFound.push({ key: "contractNo", label: "Số HĐ", value: contractNo });
  if (partyName) fieldsFound.push({ key: "partyName", label: contractTypeHint === "labor" ? "Người lao động" : "Bên A", value: partyName });
  if (signedDate) fieldsFound.push({ key: "signedDate", label: "Ngày ký", value: formatDate(signedDate) });
  if (effectiveFrom) fieldsFound.push({ key: "effective", label: "Hiệu lực", value: `${formatDate(effectiveFrom)}${effectiveTo ? ` – ${formatDate(effectiveTo)}` : ""}` });
  if (valueVnd !== null) fieldsFound.push({ key: "valueVnd", label: "Giá trị", value: formatVnd(valueVnd) });
  if (taxCode) fieldsFound.push({ key: "taxCode", label: "Mã số thuế", value: taxCode });
  if (idNumber) fieldsFound.push({ key: "idNumber", label: "Số CCCD", value: idNumber });

  return {
    contractTypeHint, contractNo, title, signedDate, effectiveFrom, effectiveTo,
    valueVnd, partyName, taxCode, idNumber, laborTypeHint, fieldsFound,
  };
}
