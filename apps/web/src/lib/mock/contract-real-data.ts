import { deflateRawSync } from "node:zlib";

export type DocxRun = { text: string; bold?: boolean; italic?: boolean };
export type DocxBlock =
  | { type: "h"; level: 1 | 2 | 3; text: string }
  | { type: "p"; runs: DocxRun[] }
  | { type: "bullet"; text: string; level?: number }
  | { type: "table"; head: string[]; rows: string[][] };

export interface LegacyServiceDocxSpec {
  contractNo: string;
  signedDateText: string;
  customerName: string;
  customerAddress: string;
  customerTaxCode: string;
  customerRep: string;
  companyName: string;
  companyRep: string;
  companyLicenseNo: string;
  sites: { code: string; name: string; address: string; posts: number; monthlyFeeVnd: number }[];
  effectiveFromText: string;
  effectiveToText: string;
  monthlyTotalText: string;
  totalValueText: string;
  durationMonths: number;
}

export interface LegacyLaborDocxSpec {
  contractNo: string;
  signedDateText: string;
  companyName: string;
  companyTaxCode: string;
  companyAddress: string;
  companyRep: string;
  employeeName: string;
  employeeDobText: string;
  employeeIdNumber: string;
  employeeAddress: string;
  jobTitle: string;
  laborTypeText: string;
  effectiveFromText: string;
  effectiveToText: string | null;
  hourlyRateText: string;
  monthlyBaseText: string;
  allowanceText: string;
}

export interface SampleImportFile {
  id: string;
  type: "service" | "labor";
  contractNo: string;
  label: string;
  description: string;
  docxUrl: string;
  docxName: string;
  scanUrl: string;
  scanName: string;
}

export const SAMPLE_IMPORT_FILES: SampleImportFile[] = [
  {
    id: "sample-service-19-2025",
    type: "service",
    contractNo: "19/2025/HĐDV",
    label: "HĐ dịch vụ 19/2025/HĐDV – An Phú Land",
    description: "5 chốt 24/24 × 19.000.000 đ/tháng (Tổng 1.140.000.000 đ) + bản scan đóng dấu",
    docxUrl: "/mau-hop-dong/hd-dich-vu-bao-ve-an-phu-2025.docx",
    docxName: "hd-dich-vu-bao-ve-an-phu-2025.docx",
    scanUrl: "/mau-hop-dong/hd-dich-vu-bao-ve-an-phu-2025-scan.pdf",
    scanName: "hd-dich-vu-bao-ve-an-phu-2025-scan.pdf",
  },
  {
    id: "sample-labor-105-2025",
    type: "labor",
    contractNo: "105/2025/HĐLĐ",
    label: "HĐ lao động 105/2025/HĐLĐ – Bảo vệ mục tiêu",
    description: "Theo Bộ luật Lao động 2019 & TT 10/2020/TT-BLĐTBXH + bản scan đóng dấu",
    docxUrl: "/mau-hop-dong/hd-lao-dong-bao-ve-2025.docx",
    docxName: "hd-lao-dong-bao-ve-2025.docx",
    scanUrl: "/mau-hop-dong/hd-lao-dong-mau-scan.pdf",
    scanName: "hd-lao-dong-mau-scan.pdf",
  },
];

// ===== Mẫu văn bản pháp lý Markdown chuẩn =====

export const SERVICE_CONTRACT_TEMPLATE_BODY = `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM

Độc lập – Tự do – Hạnh phúc

# HỢP ĐỒNG CUNG CẤP DỊCH VỤ BẢO VỆ

Số: {{so_hop_dong}}

- *Căn cứ Bộ luật Dân sự số 91/2015/QH13 được Quốc hội nước CHXHCN Việt Nam thông qua ngày 24/11/2015;*
- *Căn cứ Luật Thương mại số 36/2005/QH11 được Quốc hội nước CHXHCN Việt Nam thông qua ngày 14/06/2005;*
- *Căn cứ Nghị định số 96/2016/NĐ-CP ngày 01/07/2016 và Nghị định số 56/2023/NĐ-CP ngày 24/07/2023 của Chính phủ quy định điều kiện về an ninh, trật tự đối với một số ngành, nghề đầu tư kinh doanh có điều kiện;*
- *Căn cứ nhu cầu và năng lực thực tế của hai Bên.*

Hôm nay, ngày {{ngay_ky}}, chúng tôi gồm các bên dưới đây:

## Bên A: Bên thuê dịch vụ bảo vệ

- Tên doanh nghiệp/tổ chức: **{{ten_khach_hang}}**
- Địa chỉ trụ sở chính: {{dia_chi_khach_hang}}
- Mã số thuế: {{ma_so_thue}}

## Bên B: Bên cung cấp dịch vụ bảo vệ chuyên nghiệp

- Tên đơn vị cung cấp: **{{ten_cong_ty}}**
- Điều kiện hành nghề: Doanh nghiệp kinh doanh dịch vụ bảo vệ đáp ứng đủ điều kiện an ninh, trật tự theo Nghị định 96/2016/NĐ-CP và Nghị định 56/2023/NĐ-CP.

Hai Bên thống nhất ký kết Hợp đồng cung cấp dịch vụ bảo vệ với các điều khoản cụ thể sau đây:

## Điều 1. Phạm vi và địa điểm cung cấp dịch vụ

1. Bên A đồng ý thuê và Bên B đồng ý cung cấp dịch vụ bảo vệ chuyên nghiệp nhằm đảm bảo an ninh, trật tự, an toàn tài sản và con người 24/24 giờ mỗi ngày (kể cả ngày nghỉ, lễ, Tết) tại các mục tiêu sau:

{{danh_sach_muc_tieu}}

2. Nội dung công việc bảo vệ bao gồm: kiểm soát người, phương tiện, hàng hóa ra vào mục tiêu theo nội quy của Bên A; tuần tra kiểm soát định kỳ ban ngày và ban đêm; giám sát phòng cháy, chữa cháy (PCCC) và xử lý ban đầu các sự cố khẩn cấp.

## Điều 2. Tiêu chuẩn nhân viên bảo vệ theo Nghị định 96/2016/NĐ-CP và Nghị định 56/2023/NĐ-CP

1. Nhân viên bảo vệ do Bên B bố trí phải có lý lịch rõ ràng, đủ điều kiện sức khỏe, được đào tạo nghiệp vụ bảo vệ và cấp Chứng chỉ nghiệp vụ bảo vệ theo quy định của cơ quan Công an có thẩm quyền.
2. Bên B bảo đảm bố trí đủ quân số theo định biên đã thống nhất; mang đồng phục chỉnh tề, đeo bảng tên và sử dụng công cụ hỗ trợ hợp pháp theo giấy phép.
3. Bên B thay người trong vòng *24 giờ* kể từ khi có nhân viên vắng đột xuất hoặc có văn bản yêu cầu thay thế hợp lý từ Bên A.
4. Bên B chịu hoàn toàn trách nhiệm quản lý lao động, tiền lương, BHXH, BHYT, BHTN và an toàn lao động đối với lực lượng bảo vệ của mình.

## Điều 3. Phí dịch vụ và điều khoản thanh toán

| Hạng mục | Nội dung / Giá trị |
| --- | --- |
| Tổng giá trị hợp đồng | {{gia_tri_hop_dong}} |
| Thuế và trang thiết bị | Đã bao gồm đồng phục, công cụ hỗ trợ và chi phí quản lý |
| Kỳ thanh toán | Hằng tháng, chuyển khoản trước ngày 10 tháng kế tiếp |
| Ca trực ngày Lễ, Tết | Áp dụng theo quy định của Bộ luật Lao động |

- Hồ sơ thanh toán gồm: Biên bản nghiệm thu khối lượng dịch vụ tháng có xác nhận hai Bên và Hóa đơn giá trị gia tăng (GTGT 10%) hợp lệ.

## Điều 4. Thời hạn hợp đồng

1. Hợp đồng có hiệu lực từ ngày {{ngay_hieu_luc}} đến ngày {{ngay_het_han}}.
2. Trường hợp gia hạn hoặc chấm dứt trước hạn, một Bên phải thông báo cho Bên còn lại bằng văn bản trước ít nhất 30 ngày.

## Điều 5. Quyền và nghĩa vụ của hai bên

- Bên A có quyền kiểm tra, giám sát chất lượng trực bảo vệ; có nghĩa vụ thanh toán phí dịch vụ đúng hạn, bàn giao nội quy mục tiêu, sơ đồ mặt bằng và phòng trực bảo vệ.
- Bên B có nghĩa vụ xây dựng phương án bảo vệ khả thi, bố trí nhân sự đúng tiêu chuẩn, bảo mật thông tin nội bộ của Bên A và thông báo ngay mọi sự cố an ninh phát sinh.

## Điều 6. Trách nhiệm bồi thường thiệt hại và miễn trừ

1. Khi xảy ra mất mát, hư hỏng tài sản tại mục tiêu do lỗi trực tiếp của nhân viên Bên B (bỏ vị trí, ngủ trong ca trực, thông đồng gây thiệt hại), Bên B phối hợp lập biên bản và bồi thường theo giá trị thực tế sau khấu hao.
2. Bên B được miễn trừ trách nhiệm đối với thiệt hại do sự kiện bất khả kháng, tài sản không bàn giao quản lý hoặc do lỗi nội bộ của Bên A.

## Điều 7. Sự kiện bất khả kháng

Sự kiện bất khả kháng gồm thiên tai, hỏa hoạn từ nguồn điện nội bộ ngoài kiểm soát, dịch bệnh, chiến tranh hoặc thay đổi chính sách pháp luật. Bên bị ảnh hưởng phải thông báo kịp thời và áp dụng biện pháp giảm thiểu thiệt hại.

## Điều 8. Giải quyết tranh chấp

Hợp đồng được điều chỉnh theo pháp luật Việt Nam. Mọi tranh chấp ưu tiên giải quyết qua thương lượng, hòa giải; nếu không thành sẽ đưa ra Tòa án nhân dân có thẩm quyền giải quyết.

## Điều 9. Điều khoản chung

Hợp đồng được lập thành 02 bản có giá trị pháp lý như nhau, mỗi Bên giữ 01 bản làm căn cứ thực hiện.

| ĐẠI DIỆN BÊN A | ĐẠI DIỆN BÊN B |
| --- | --- |
| *(Ký, ghi rõ họ tên và đóng dấu)* | *(Ký, ghi rõ họ tên và đóng dấu)* |
`;

export const SERVICE_CONTRACT_TEMPLATE_V2_BODY = SERVICE_CONTRACT_TEMPLATE_BODY
  .replace(
    "## Điều 4.",
    `## Điều 4. Bảo hiểm trách nhiệm nghề nghiệp và đối chiếu hồ sơ

1. Bên B duy trì hợp đồng bảo hiểm trách nhiệm nghề nghiệp dịch vụ bảo vệ với hạn mức tối thiểu **5.000.000.000 đồng/vụ** trong suốt thời gian thực hiện hợp đồng.
2. Hai Bên định kỳ đối chiếu bản scan văn bản gốc, phụ lục điều chỉnh quân số và biên bản bàn giao mục tiêu khi phát sinh thay đổi định biên.

## Điều 5.`,
  )
  .replace("## Điều 5. Quyền và nghĩa vụ", "## Điều 6. Quyền và nghĩa vụ")
  .replace("## Điều 6. Trách nhiệm bồi thường", "## Điều 7. Trách nhiệm bồi thường")
  .replace("## Điều 7. Sự kiện bất khả kháng", "## Điều 8. Sự kiện bất khả kháng")
  .replace("## Điều 8. Giải quyết tranh chấp", "## Điều 9. Giải quyết tranh chấp")
  .replace("## Điều 9. Điều khoản chung", "## Điều 10. Điều khoản chung");

export const LABOR_CONTRACT_TEMPLATE_BODY = `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM

Độc lập – Tự do – Hạnh phúc

# HỢP ĐỒNG LAO ĐỘNG

Số: {{so_hop_dong}}

- *Căn cứ Bộ luật Lao động số 45/2019/QH14 thông qua ngày 20/11/2019;*
- *Căn cứ Thông tư số 10/2020/TT-BLĐTBXH ngày 12/11/2020 của Bộ Lao động – Thương binh và Xã hội quy định chi tiết và hướng dẫn thi hành một số điều của Bộ luật Lao động về nội dung của hợp đồng lao động.*

## Bên A: Người sử dụng lao động

- Tên doanh nghiệp: **{{ten_cong_ty}}**

## Bên B: Người lao động

- Họ và tên: **{{ho_ten}}**
- Ngày sinh: {{ngay_sinh}}
- Số Căn cước công dân (CCCD): {{so_cccd}}

## Điều 1. Loại hợp đồng, thời hạn và địa điểm làm việc

1. Hợp đồng có hiệu lực từ ngày {{ngay_hieu_luc}} đến ngày {{ngay_het_han}}.
2. Địa điểm làm việc: Tại các mục tiêu do Công ty ký hợp đồng bảo vệ theo phân công điều động hợp lý từng thời kỳ.

## Điều 2. Công việc, vị trí làm việc và thời giờ làm việc

1. Chức danh công việc: **{{chuc_danh}}**
2. Nhiệm vụ chính: trực gác, tuần tra an ninh vòng ngoài, kiểm soát người, phương tiện và hàng hóa tại khu vực sảnh, bãi xe, kho hàng và vành đai mục tiêu; giám sát an toàn PCCC và lập biên bản sự cố ban đầu báo cáo Chỉ huy mục tiêu.
3. Thời giờ làm việc: Làm việc theo chế độ ca kíp do Công ty sắp xếp, bảo đảm thời giờ làm việc bình thường, thời gian nghỉ chuyển ca và ngày nghỉ hằng tuần theo Bộ luật Lao động 2019.

## Điều 3. Tiền lương, phụ cấp và hình thức trả lương

| Khoản mục | Mức áp dụng |
| --- | --- |
| Đơn giá / Mức lương thỏa thuận | {{muc_luong}} |
| Phụ cấp ca đêm, trách nhiệm | Theo quy chế lương hiện hành của Công ty |
| Hình thức và kỳ trả lương | Chuyển khoản hằng tháng vào tài khoản ngân hàng |

## Điều 4. Chế độ bảo hiểm và phúc lợi

1. Người sử dụng lao động đóng đầy đủ BHXH, BHYT, BHTN cho Người lao động theo quy định pháp luật hiện hành.
2. Người lao động được hưởng phép năm, nghỉ lễ Tết, thưởng và khám sức khỏe định kỳ theo quy chế của Công ty.

## Điều 5. Trang bị bảo hộ lao động và đào tạo nghiệp vụ

Công ty cấp phát đồng phục, giày bảo hộ, bộ đàm, đèn pin và tổ chức tập huấn định kỳ về nghiệp vụ bảo vệ, PCCC và sơ cấp cứu cho Người lao động.

## Điều 6. Quyền và nghĩa vụ của hai bên

- Người lao động có quyền được bảo đảm việc làm, nhận lương đúng hạn, từ chối công việc có nguy cơ đe dọa trực tiếp tính mạng và có nghĩa vụ tuân thủ Nội quy lao động, kỷ luật ca trực.
- Người sử dụng lao động có quyền điều hành, phân công ca trực, xử lý kỷ luật lao động và có nghĩa vụ thực hiện đúng mọi cam kết về lương, thưởng, bảo hiểm.

## Điều 7. Điều khoản thi hành

Hợp đồng được lập thành 02 bản có giá trị pháp lý như nhau, Công ty giữ 01 bản và Người lao động giữ 01 bản.

| ĐẠI DIỆN NGƯỜI SỬ DỤNG LAO ĐỘNG | NGƯỜI LAO ĐỘNG |
| --- | --- |
| *(Ký, ghi rõ họ tên và đóng dấu)* | *(Ký, ghi rõ họ tên)* |
`;

// ===== Bộ đóng gói .docx chuẩn OOXML (ZIP + IEEE CRC-32) =====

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

function buildZipWithCrc(entries: Record<string, string>): Buffer {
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

const escapeXml = (s: string) =>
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
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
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

// ===== Dựng .docx hợp đồng cũ (dịch vụ & lao động) =====

const fmtMoney = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export function buildLegacyServiceDocx(spec: LegacyServiceDocxSpec): Buffer {
  const siteRows = spec.sites.map((s, idx) => [
    String(idx + 1),
    `${s.code} – ${s.name} (${s.address})`,
    `${s.posts} chốt 24/24`,
    `${fmtMoney(s.monthlyFeeVnd)} đ/chốt`,
    `${fmtMoney(s.posts * s.monthlyFeeVnd)} đ/tháng`,
  ]);

  return buildValidDocx([
    { type: "p", runs: [{ text: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", bold: true }] },
    { type: "p", runs: [{ text: "Độc lập – Tự do – Hạnh phúc", bold: true }] },
    { type: "h", level: 1, text: "HỢP ĐỒNG CUNG CẤP DỊCH VỤ BẢO VỆ" },
    { type: "p", runs: [{ text: `Số: ${spec.contractNo}`, italic: true }] },
    { type: "bullet", text: "Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24/11/2015;" },
    { type: "bullet", text: "Căn cứ Luật Thương mại số 36/2005/QH11 ngày 14/06/2005;" },
    { type: "bullet", text: "Căn cứ Nghị định 96/2016/NĐ-CP và Nghị định 56/2023/NĐ-CP về điều kiện an ninh, trật tự;" },
    { type: "p", runs: [{ text: `Hôm nay, ngày ${spec.signedDateText}, chúng tôi gồm:` }] },
    { type: "h", level: 2, text: `Bên A: ${spec.customerName}` },
    { type: "bullet", text: `Tên doanh nghiệp: ${spec.customerName}` },
    { type: "bullet", text: `Địa chỉ trụ sở: ${spec.customerAddress}` },
    { type: "bullet", text: `Mã số thuế: ${spec.customerTaxCode}` },
    { type: "bullet", text: `Người đại diện: ${spec.customerRep}` },
    { type: "h", level: 2, text: `Bên B: ${spec.companyName}` },
    { type: "bullet", text: `Giấy chứng nhận đủ điều kiện ANTT số: ${spec.companyLicenseNo} do Phòng PC06 cấp` },
    { type: "bullet", text: `Người đại diện: ${spec.companyRep}` },
    { type: "h", level: 2, text: "Điều 1. Nội dung, mục tiêu và quân số bảo vệ" },
    {
      type: "p",
      runs: [{ text: "Bên B cung cấp dịch vụ bảo vệ chuyên nghiệp 24/24 giờ mỗi ngày tại các mục tiêu sau:" }],
    },
    {
      type: "table",
      head: ["STT", "Mục tiêu bảo vệ", "Quy mô chốt trực", "Đơn giá tháng", "Thành tiền / tháng"],
      rows: siteRows,
    },
    { type: "h", level: 2, text: "Điều 2. Tiêu chuẩn nhân viên bảo vệ theo Nghị định 96/2016/NĐ-CP" },
    { type: "bullet", text: "Nhân viên bảo vệ có lý lịch rõ ràng, đủ sức khỏe và được cấp Chứng chỉ nghiệp vụ bảo vệ." },
    { type: "bullet", text: "Mặc đồng phục chỉnh tề, đeo bảng tên và được trang bị bộ đàm, đèn pin, công cụ hỗ trợ hợp pháp." },
    { type: "bullet", text: "Bên B thay thế nhân sự trong vòng 24 giờ khi có ca vắng đột xuất hoặc yêu cầu hợp lý từ Bên A." },
    { type: "h", level: 2, text: "Điều 3. Giá trị hợp đồng và điều khoản thanh toán" },
    { type: "p", runs: [{ text: "Phí dịch vụ bảo vệ hằng tháng: ", bold: true }, { text: `${spec.monthlyTotalText}.` }] },
    {
      type: "p",
      runs: [{ text: `Tổng giá trị hợp đồng (${spec.durationMonths} tháng): `, bold: true }, { text: `${spec.totalValueText}.` }],
    },
    { type: "bullet", text: "Thanh toán chuyển khoản hằng tháng trước ngày 10 theo biên bản nghiệm thu và hóa đơn GTGT." },
    { type: "h", level: 2, text: "Điều 4. Thời hạn thực hiện hợp đồng" },
    {
      type: "p",
      runs: [{ text: `Hợp đồng có hiệu lực từ ngày ${spec.effectiveFromText} đến hết ngày ${spec.effectiveToText}.` }],
    },
    { type: "h", level: 2, text: "Điều 5. Quyền và nghĩa vụ của Bên A" },
    { type: "bullet", text: "Kiểm tra, giám sát ca trực; thanh toán đầy đủ phí dịch vụ đúng thời hạn đã thỏa thuận." },
    { type: "h", level: 2, text: "Điều 6. Quyền và nghĩa vụ của Bên B" },
    { type: "bullet", text: "Bảo đảm quân số trực liên tục 24/24 giờ, thực hiện tuần tra PCCC và báo cáo sự cố kịp thời." },
    { type: "h", level: 2, text: "Điều 7. Trách nhiệm bồi thường thiệt hại" },
    { type: "p", runs: [{ text: "Nếu xảy ra mất mát tài sản do lỗi trực tiếp của nhân viên Bên B, Bên B bồi thường theo biên bản giám định thực tế." }] },
    { type: "h", level: 2, text: "Điều 8. Giải quyết tranh chấp" },
    { type: "p", runs: [{ text: "Ưu tiên thương lượng hòa giải; tranh chấp không giải quyết được sẽ chuyển Tòa án có thẩm quyền." }] },
    { type: "h", level: 2, text: "Điều 9. Hiệu lực và số bản hợp đồng" },
    { type: "p", runs: [{ text: "Hợp đồng lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản." }] },
    {
      type: "table",
      head: ["ĐẠI DIỆN BÊN A", "ĐẠI DIỆN BÊN B"],
      rows: [[`${spec.customerRep} (Đã ký và đóng dấu)`, `${spec.companyRep} (Đã ký và đóng dấu)`]],
    },
  ]);
}

export function buildLegacyLaborDocx(spec: LegacyLaborDocxSpec): Buffer {
  const termText = spec.effectiveToText
    ? `Hợp đồng lao động xác định thời hạn từ ngày ${spec.effectiveFromText} đến hết ngày ${spec.effectiveToText}.`
    : `Hợp đồng lao động không xác định thời hạn, hiệu lực từ ngày ${spec.effectiveFromText}.`;

  return buildValidDocx([
    { type: "p", runs: [{ text: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", bold: true }] },
    { type: "p", runs: [{ text: "Độc lập – Tự do – Hạnh phúc", bold: true }] },
    { type: "h", level: 1, text: "HỢP ĐỒNG LAO ĐỘNG" },
    { type: "p", runs: [{ text: `Số: ${spec.contractNo}`, italic: true }] },
    { type: "bullet", text: "Căn cứ Bộ luật Lao động số 45/2019/QH14 thông qua ngày 20/11/2019;" },
    { type: "bullet", text: "Căn cứ Thông tư số 10/2020/TT-BLĐTBXH hướng dẫn về nội dung hợp đồng lao động;" },
    { type: "p", runs: [{ text: `Hôm nay, ngày ${spec.signedDateText}, hai bên cùng thỏa thuận ký kết hợp đồng:` }] },
    { type: "h", level: 2, text: "Bên A: Người sử dụng lao động" },
    { type: "bullet", text: `Tên doanh nghiệp: ${spec.companyName}` },
    { type: "bullet", text: `Mã số thuế: ${spec.companyTaxCode} – Địa chỉ: ${spec.companyAddress}` },
    { type: "bullet", text: `Người đại diện: ${spec.companyRep}` },
    { type: "h", level: 2, text: "Bên B: Người lao động" },
    { type: "bullet", text: `Họ và tên: ${spec.employeeName}` },
    { type: "bullet", text: `Ngày sinh: ${spec.employeeDobText}` },
    { type: "bullet", text: `Số CCCD: ${spec.employeeIdNumber}` },
    { type: "bullet", text: `Nơi cư trú: ${spec.employeeAddress}` },
    { type: "h", level: 2, text: "Điều 1. Loại hợp đồng và địa điểm làm việc" },
    { type: "bullet", text: `Loại hợp đồng: ${spec.laborTypeText}` },
    { type: "p", runs: [{ text: termText }] },
    { type: "bullet", text: "Địa điểm làm việc: Tại các mục tiêu do Công ty bố trí theo quyết định điều động." },
    { type: "h", level: 2, text: "Điều 2. Công việc, chức danh và thời giờ làm việc" },
    { type: "bullet", text: `Chức danh: ${spec.jobTitle}` },
    { type: "bullet", text: "Nhiệm vụ: tuần tra vành đai, kiểm soát an ninh khu vực sảnh, bãi xe, kho hàng và trực phòng chống cháy nổ (PCCC)." },
    { type: "bullet", text: "Thời giờ làm việc theo lịch phân công ca kíp của Công ty, bảo đảm nghỉ chuyển ca và phép năm theo luật định." },
    { type: "h", level: 2, text: "Điều 3. Tiền lương, phụ cấp và kỳ trả lương" },
    {
      type: "table",
      head: ["Khoản thu nhập", "Mức áp dụng", "Ghi chú"],
      rows: [
        ["Đơn giá lương giờ làm việc", spec.hourlyRateText, "Tính theo bảng công đã duyệt hằng tháng"],
        ["Thu nhập tháng tham chiếu", spec.monthlyBaseText, "Theo ca tiêu chuẩn 26 công / tháng"],
        ["Phụ cấp ca đêm, trách nhiệm", spec.allowanceText, "Chi trả cùng kỳ lương ngày 05 tháng kế tiếp"],
      ],
    },
    { type: "h", level: 2, text: "Điều 4. Chế độ bảo hiểm và phúc lợi" },
    { type: "bullet", text: "Người lao động tham gia đầy đủ BHXH, BHYT, BHTN và được khám sức khỏe định kỳ hằng năm." },
    { type: "h", level: 2, text: "Điều 5. Trang bị đồng phục và bảo hộ lao động" },
    { type: "bullet", text: "Công ty cấp phát đồng phục bảo vệ, giày, áo mưa, đèn pin, bộ đàm phục vụ công tác trực ca." },
    { type: "h", level: 2, text: "Điều 6. Quyền và nghĩa vụ của hai bên" },
    { type: "bullet", text: "Thực hiện đầy đủ nội quy lao động, quy trình trực ca, bàn giao sổ sách khi giao ca." },
    { type: "h", level: 2, text: "Điều 7. Điều khoản thi hành" },
    { type: "p", runs: [{ text: "Hợp đồng lập thành 02 bản có giá trị ngang nhau, mỗi bên giữ 01 bản thực hiện." }] },
    {
      type: "table",
      head: ["ĐẠI DIỆN BÊN A", "NGƯỜI LAO ĐỘNG"],
      rows: [[`${spec.companyRep} (Đã ký)`, `${spec.employeeName} (Đã ký)`]],
    },
  ]);
}

// ===== Đọc PDF bản scan tiếng Việt từ public/mau-hop-dong/ (có cache) =====

const scanPdfCache = new Map<string, Buffer>();

/** Tạo tệp PDF 1 trang hợp lệ (ASCII) làm fallback nếu chưa có file PDF tĩnh */
export function minimalDemoPdf(text: string): Buffer {
  const safe = text.replace(/[()\\]/g, "").replace(/[^\x20-\x7e]/g, " ");
  const stream = `BT /F1 14 Tf 56 760 Td (${safe}) Tj 0 -24 Td (Ban scan demo luu trong he thong ERP Bao ve.) Tj ET`;
  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    `5 0 obj << /Length ${Buffer.byteLength(stream)} >> stream\n${stream}\nendstream endobj\n`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(out));
    out += obj;
  }
  const xrefPos = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  out += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "ascii");
}

function nodeBuiltins(): { fs: typeof import("node:fs"); path: typeof import("node:path") } | null {
  if (typeof window !== "undefined" || typeof process === "undefined") return null;
  const getBuiltin = (process as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  if (typeof getBuiltin !== "function") return null;
  const fs = getBuiltin("node:fs") as typeof import("node:fs") | undefined;
  const path = getBuiltin("node:path") as typeof import("node:path") | undefined;
  return fs && path ? { fs, path } : null;
}

/** Đọc PDF scan thật từ thư mục public/mau-hop-dong/ (cache theo tên tệp để seed tất định) */
export function loadScanPdf(fileName: string, fallbackText: string): Buffer {
  const hit = scanPdfCache.get(fileName);
  if (hit) return hit;
  const node = nodeBuiltins();
  if (node) {
    const candidates = [
      node.path.join(process.cwd(), "public", "mau-hop-dong", fileName),
      node.path.join(process.cwd(), "apps", "web", "public", "mau-hop-dong", fileName),
    ];
    for (const p of candidates) {
      if (!node.fs.existsSync(p)) continue;
      try {
        const buf = node.fs.readFileSync(p);
        if (buf.subarray(0, 5).toString("ascii") === "%PDF-") {
          scanPdfCache.set(fileName, buf);
          return buf;
        }
      } catch {
        // Fall back to minimal ASCII PDF below
      }
    }
  }
  const fb = minimalDemoPdf(fallbackText);
  scanPdfCache.set(fileName, fb);
  return fb;
}
