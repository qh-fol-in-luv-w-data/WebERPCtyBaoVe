import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(__dirname, "..");
const require = createRequire(path.join(WEB_DIR, "package.json"));

const ts = require("typescript");
const Module = require("node:module");
const { chromium } = require("@playwright/test");

// Cho phép require trực tiếp file .ts với alias @/
Module._extensions[".ts"] = function loadTs(mod, filename) {
  const src = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  return mod._compile(outputText, filename);
};
const origResolve = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, ...rest) {
  const mapped = request.startsWith("@/")
    ? path.join(WEB_DIR, "src", request.slice(2))
    : request;
  return origResolve.call(this, mapped, parent, ...rest);
};

const {
  buildLegacyServiceDocx,
  buildLegacyLaborDocx,
} = require(path.join(WEB_DIR, "src/lib/mock/contract-real-data.ts"));
const { createSeedData } = require(path.join(WEB_DIR, "src/lib/mock/seed.ts"));
const { DEMO_NOW } = require(path.join(WEB_DIR, "src/lib/mock/fixtures.ts"));
const { formatDate } = require(path.join(WEB_DIR, "src/lib/domain/format.ts"));

const OUT_DIR = path.join(WEB_DIR, "public/mau-hop-dong");
fs.mkdirSync(OUT_DIR, { recursive: true });

function stampSvg(orgName, roleLabel, color = "#b91c1c") {
  const safeOrg = orgName.slice(0, 32).toUpperCase();
  return `
    <svg width="118" height="118" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" style="transform: rotate(-11deg); opacity: 0.88;">
      <circle cx="60" cy="60" r="54" fill="none" stroke="${color}" stroke-width="2.5"/>
      <circle cx="60" cy="60" r="48" fill="none" stroke="${color}" stroke-width="1"/>
      <circle cx="60" cy="60" r="30" fill="none" stroke="${color}" stroke-width="1" stroke-dasharray="2 2"/>
      <text x="60" y="25" text-anchor="middle" font-size="6.8" font-weight="700" fill="${color}" font-family="Arial, sans-serif">${safeOrg}</text>
      <text x="60" y="57" text-anchor="middle" font-size="8.2" font-weight="700" fill="${color}" font-family="Arial, sans-serif">ĐÃ KÝ ĐÓNG DẤU</text>
      <text x="60" y="69" text-anchor="middle" font-size="6.8" font-weight="700" fill="${color}" font-family="Arial, sans-serif">${roleLabel}</text>
      <text x="60" y="99" text-anchor="middle" font-size="6.5" font-weight="600" fill="${color}" font-family="Arial, sans-serif">★ BẢN LƯU HỒ SƠ ★</text>
    </svg>
  `;
}

function sigPath(seed = 1) {
  if (seed === 2) {
    return `<svg width="130" height="44" viewBox="0 0 140 50" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 34 C 24 10, 36 12, 34 32 C 33 40, 48 16, 62 22 C 74 26, 80 14, 96 24 C 106 30, 118 22, 130 20" fill="none" stroke="#1e3a8a" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M26 39 C 52 35, 88 33, 124 31" fill="none" stroke="#1e3a8a" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg width="130" height="44" viewBox="0 0 140 50" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 30 C 18 8, 30 8, 28 32 C 26 42, 42 12, 54 24 C 66 36, 76 10, 92 22 C 104 30, 114 14, 128 24" fill="none" stroke="#1d4ed8" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M22 40 Q 72 34 122 36" fill="none" stroke="#1d4ed8" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`;
}

function wrapScanHtml({ docCode, title, subtitle, signedLine, partyBlockHtml, clausesHtml, tableHtml, leftSigner, rightSigner }) {
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<style>
  @page { size: A4; margin: 14mm 15mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Times New Roman", Georgia, serif;
    font-size: 12.2px;
    line-height: 1.48;
    color: #1c1917;
    background: #fcfbf7;
  }
  .sheet {
    position: relative;
    padding: 10px 14px 14px;
    border: 1px solid #d6d3cd;
    background: linear-gradient(180deg, #fdfcf9 0%, #faf8f2 100%);
  }
  .stamp-badge {
    position: absolute;
    top: 8px;
    right: 12px;
    border: 1.5px solid #b91c1c;
    color: #b91c1c;
    padding: 2px 7px;
    font-family: Arial, sans-serif;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.4px;
    transform: rotate(2deg);
    background: rgba(254, 242, 242, 0.72);
  }
  .header { text-align: center; margin-bottom: 10px; }
  .nation { font-weight: 700; font-size: 12.5px; letter-spacing: 0.3px; }
  .motto {
    display: inline-block;
    font-weight: 700;
    font-size: 12px;
    border-bottom: 1px solid #1c1917;
    padding-bottom: 2px;
    margin-bottom: 10px;
  }
  h1 {
    margin: 6px 0 3px;
    font-size: 16.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }
  .sub { font-style: italic; font-size: 12px; color: #44403c; margin: 0 0 4px; }
  .doc-no { font-weight: 700; font-size: 12.5px; margin: 2px 0 8px; }
  .legal-bases { margin: 0 0 8px 18px; padding: 0; font-style: italic; font-size: 11.4px; }
  .legal-bases li { margin-bottom: 2px; }
  .parties {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin: 8px 0 10px;
    padding: 8px 10px;
    border: 1px solid #e7e5e4;
    background: #ffffff;
  }
  .party h2 { margin: 0 0 4px; font-size: 12px; text-transform: uppercase; color: #1c1917; }
  .party p { margin: 2px 0; font-size: 11.4px; }
  h3 {
    margin: 9px 0 4px;
    font-size: 12.2px;
    font-weight: 700;
    border-bottom: 0.5px solid #e7e5e4;
    padding-bottom: 2px;
  }
  p { margin: 3px 0; text-align: justify; }
  ul { margin: 3px 0 4px 18px; padding: 0; }
  li { margin-bottom: 2px; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 6px 0 8px;
    font-size: 11.2px;
    background: #fff;
  }
  th, td {
    border: 1px solid #a8a29e;
    padding: 4px 6px;
    vertical-align: top;
  }
  th { background: #f5f5f4; text-align: left; font-weight: 700; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sign-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-top: 12px;
    padding-top: 6px;
  }
  .sign-box { text-align: center; position: relative; min-height: 132px; }
  .sign-box .role { font-weight: 700; font-size: 11.8px; text-transform: uppercase; }
  .sign-box .note { font-style: italic; font-size: 10.6px; color: #57534e; margin-bottom: 4px; }
  .sign-visual {
    position: relative;
    height: 92px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .sign-visual .stamp-wrap { position: absolute; left: 50%; transform: translateX(-50%); }
  .sign-visual .ink-wrap { position: relative; z-index: 2; }
  .signer-name { font-weight: 700; font-size: 11.6px; margin-top: 2px; }
  .footer-meta {
    margin-top: 8px;
    border-top: 1px dashed #d6d3cd;
    padding-top: 4px;
    display: flex;
    justify-content: space-between;
    font-family: Arial, sans-serif;
    font-size: 9.2px;
    color: #57534e;
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="stamp-badge">BẢN SAO LƯU HỒ SƠ — ĐÃ KÝ ĐÓNG DẤU</div>
    <div class="header">
      <div class="nation">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
      <div class="motto">Độc lập – Tự do – Hạnh phúc</div>
      <h1>${title}</h1>
      ${subtitle ? `<div class="sub">${subtitle}</div>` : ""}
      <div class="doc-no">Số: ${docCode}</div>
    </div>
    <p><em>${signedLine}</em></p>
    <div class="parties">${partyBlockHtml}</div>
    ${clausesHtml}
    ${tableHtml}
    <div class="sign-grid">
      <div class="sign-box">
        <div class="role">${leftSigner.role}</div>
        <div class="note">(Ký, ghi rõ họ tên và đóng dấu)</div>
        <div class="sign-visual">
          <div class="stamp-wrap">${stampSvg(leftSigner.org, leftSigner.stampRole, "#b91c1c")}</div>
          <div class="ink-wrap">${sigPath(1)}</div>
        </div>
        <div class="signer-name">${leftSigner.name}</div>
      </div>
      <div class="sign-box">
        <div class="role">${rightSigner.role}</div>
        <div class="note">${rightSigner.hasStamp ? "(Ký, ghi rõ họ tên và đóng dấu)" : "(Ký, ghi rõ họ tên)"}</div>
        <div class="sign-visual">
          ${rightSigner.hasStamp ? `<div class="stamp-wrap">${stampSvg(rightSigner.org, rightSigner.stampRole, "#b91c1c")}</div>` : ""}
          <div class="ink-wrap">${sigPath(2)}</div>
        </div>
        <div class="signer-name">${rightSigner.name}</div>
      </div>
    </div>
    <div class="footer-meta">
      <span>Mã hồ sơ lưu trữ: ${docCode}</span>
      <span>Tài liệu scan lưu trữ nội bộ ERP Bảo vệ (không OCR)</span>
    </div>
  </div>
</body>
</html>`;
}

function buildServiceScanHtml({
  docCode,
  signedLine,
  customerName,
  customerAddress,
  customerTaxCode,
  customerRep,
  companyName,
  companyRep,
  effectiveRange,
  rowsHtml,
  totalSummary,
}) {
  return wrapScanHtml({
    docCode,
    title: "HỢP ĐỒNG CUNG CẤP DỊCH VỤ BẢO VỆ",
    subtitle: "(Theo Bộ luật Dân sự 2015, Luật Thương mại 2005, Nghị định 96/2016/NĐ-CP & Nghị định 56/2023/NĐ-CP)",
    signedLine,
    partyBlockHtml: `
      <div class="party">
        <h2>Bên A: Bên thuê dịch vụ bảo vệ</h2>
        <p><strong>Đơn vị:</strong> ${customerName}</p>
        <p><strong>Địa chỉ:</strong> ${customerAddress}</p>
        <p><strong>Mã số thuế:</strong> ${customerTaxCode}</p>
        <p><strong>Đại diện:</strong> ${customerRep}</p>
      </div>
      <div class="party">
        <h2>Bên B: Bên cung cấp dịch vụ bảo vệ</h2>
        <p><strong>Đơn vị:</strong> ${companyName}</p>
        <p><strong>Chứng nhận ANTT:</strong> Số 118/GCN-PC06 (Còn hiệu lực)</p>
        <p><strong>Tiêu chuẩn:</strong> Nhân viên có chứng chỉ nghiệp vụ PC06</p>
        <p><strong>Đại diện:</strong> ${companyRep}</p>
      </div>
    `,
    clausesHtml: `
      <ul class="legal-bases">
        <li>Căn cứ Bộ luật Dân sự số 91/2015/QH13 và Luật Thương mại số 36/2005/QH11;</li>
        <li>Căn cứ Nghị định 96/2016/NĐ-CP và Nghị định 56/2023/NĐ-CP về điều kiện an ninh, trật tự ngành bảo vệ.</li>
      </ul>
      <h3>Điều 1. Phạm vi dịch vụ, tiêu chuẩn nhân sự và thời hạn</h3>
      <p>Bên B bố trí lực lượng bảo vệ trực 24/24 giờ (ca 12 giờ luân phiên, kể cả ngày nghỉ, lễ, Tết), thực hiện kiểm soát người/phương tiện/hàng hóa, tuần tra nội ngoại vi và giám sát PCCC. Thời hạn hợp đồng: <strong>${effectiveRange}</strong>.</p>
      <h3>Điều 2. Phân bổ chốt trực, phí dịch vụ và điều khoản thanh toán</h3>
    `,
    tableHtml: `
      <table>
        <thead>
          <tr>
            <th>STT</th>
            <th>Mục tiêu / Chốt trực</th>
            <th>Định biên ca</th>
            <th style="text-align:right">Đơn giá / vị trí</th>
            <th style="text-align:right">Thành tiền / tháng</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr>
            <td colspan="4"><strong>Tổng giá trị hợp đồng đã thỏa thuận</strong></td>
            <td class="num"><strong>${totalSummary}</strong></td>
          </tr>
        </tbody>
      </table>
      <h3>Điều 3. Trách nhiệm bồi thường và điều khoản thi hành</h3>
      <p>Bên B thay người trong vòng 24 giờ nếu nhân sự vắng mặt; chịu trách nhiệm BHXH, BHYT cho nhân viên và bồi thường thiệt hại thực tế nếu xảy ra thất thoát do lỗi trực tiếp của ca trực. Thanh toán chuyển khoản trước ngày 10 hằng tháng.</p>
    `,
    leftSigner: { role: "ĐẠI DIỆN BÊN A", org: customerName, stampRole: "BÊN THUÊ DỊCH VỤ", name: customerRep },
    rightSigner: { role: "ĐẠI DIỆN BÊN B", org: companyName, stampRole: "BÊN CUNG CẤP DV", name: companyRep, hasStamp: true },
  });
}

async function main() {
  const db = createSeedData({ now: new Date(DEMO_NOW) });
  const emp6 = db.employees.find((e) => e.code === "NV0006");
  const company = db.settings.company.name;

  // 1. Sinh 2 tệp .docx mẫu thực tế cho /hop-dong/nhap
  const serviceSampleDocx = buildLegacyServiceDocx({
    contractNo: "19/2025/HĐDV",
    signedDateText: "20 tháng 12 năm 2024",
    customerName: "An Phú Land (demo)",
    customerAddress: "Cầu Giấy, Hà Nội",
    customerTaxCode: "0100000001",
    customerRep: "Ông Trần Minh Khôi – Trưởng ban quản lý",
    companyName: company,
    companyRep: "Ông Nguyễn Minh Đức – Giám đốc",
    companyLicenseNo: "118/GCN-PC06",
    sites: [
      { code: "S01", name: "An Phú Tower (demo)", address: "Cầu Giấy, Hà Nội", posts: 3, monthlyFeeVnd: 19_000_000 },
      { code: "S02", name: "An Phú Riverside (demo)", address: "Long Biên, Hà Nội", posts: 2, monthlyFeeVnd: 19_000_000 },
    ],
    effectiveFromText: "01/01/2025",
    effectiveToText: "31/12/2025",
    monthlyTotalText: "95.000.000 VNĐ/tháng",
    totalValueText: "1.140.000.000 VNĐ",
    durationMonths: 12,
  });
  fs.writeFileSync(path.join(OUT_DIR, "hd-dich-vu-bao-ve-an-phu-2025.docx"), serviceSampleDocx);

  const laborSampleDocx = buildLegacyLaborDocx({
    contractNo: "105/2025/HĐLĐ",
    signedDateText: "02 tháng 01 năm 2025",
    companyName: company,
    companyTaxCode: "0108899001",
    companyAddress: "Cầu Giấy, Hà Nội",
    companyRep: "Bà Lê Thị Thu Hằng – Trưởng phòng Nhân sự",
    employeeName: emp6.fullName,
    employeeDobText: formatDate(emp6.dob),
    employeeIdNumber: emp6.idNumber,
    employeeAddress: emp6.permanentAddress,
    jobTitle: emp6.jobTitle,
    laborTypeText: "Hợp đồng lao động xác định thời hạn (24 tháng)",
    effectiveFromText: "05/01/2025",
    effectiveToText: "04/01/2027",
    hourlyRateText: "42.000 đ/giờ",
    monthlyBaseText: "9.800.000 đ/tháng",
    allowanceText: "850.000 đ/tháng",
  });
  fs.writeFileSync(path.join(OUT_DIR, "hd-lao-dong-bao-ve-2025.docx"), laborSampleDocx);

  // 2. Render 7 tệp PDF scan tiếng Việt bằng Chromium headless
  const pdfSpecs = [
    {
      file: "sc-01-hop-dong-dich-vu-2026-scan.pdf",
      html: buildServiceScanHtml({
        docCode: "01/2026/HĐDV",
        signedLine: "Hôm nay, ngày 20 tháng 12 năm 2025, tại Hà Nội, hai Bên thống nhất ký kết hợp đồng cung cấp dịch vụ bảo vệ 24/24:",
        customerName: "An Phú Land (demo)",
        customerAddress: "Quận Cầu Giấy, Hà Nội",
        customerTaxCode: "0100000001",
        customerRep: "Ông Trần Minh Khôi – Trưởng BQL",
        companyName: company,
        companyRep: "Ông Nguyễn Minh Đức – Giám đốc",
        effectiveRange: "01/01/2026 – 30/12/2026 (12 tháng)",
        rowsHtml: `
          <tr><td>1</td><td>S01 – An Phú Tower (Cầu Giấy, Hà Nội)</td><td>3 chốt × 24/24h</td><td class="num">20.000.000 đ</td><td class="num">60.000.000 đ</td></tr>
          <tr><td>2</td><td>S02 – An Phú Riverside (Long Biên, Hà Nội)</td><td>2 chốt × 24/24h</td><td class="num">20.000.000 đ</td><td class="num">40.000.000 đ</td></tr>
        `,
        totalSummary: "1.200.000.000 đ",
      }),
    },
    {
      file: "phu-luc-01-bo-sung-muc-tieu-scan.pdf",
      html: wrapScanHtml({
        docCode: "PL01/02/2026/HĐDV",
        title: "PHỤ LỤC HỢP ĐỒNG SỐ 01",
        subtitle: "(V/v: Điều chỉnh quân số và bổ sung chốt trực bảo vệ siêu thị 24/24h)",
        signedLine: "Căn cứ Hợp đồng dịch vụ bảo vệ số 02/2026/HĐDV. Hôm nay, ngày 02 tháng 09 năm 2026, hai Bên ký Phụ lục điều chỉnh như sau:",
        partyBlockHtml: `
          <div class="party">
            <h2>Bên A: Hòa Bình Mart (demo)</h2>
            <p><strong>Mã số thuế:</strong> 0100000002</p>
            <p><strong>Địa chỉ:</strong> Hà Nội</p>
            <p><strong>Đại diện:</strong> Bà Lê Thu Hà – Giám đốc vận hành</p>
          </div>
          <div class="party">
            <h2>Bên B: ${company}</h2>
            <p><strong>Phạm vi:</strong> Hệ thống siêu thị Cầu Giấy & Quận 7</p>
            <p><strong>Giấy ANTT:</strong> 118/GCN-PC06</p>
            <p><strong>Đại diện:</strong> Ông Nguyễn Minh Đức – Giám đốc</p>
          </div>
        `,
        clausesHtml: `
          <h3>Điều 1. Điều chỉnh định biên chốt trực kể từ ngày 15/09/2026</h3>
          <p>Bổ sung 01 chốt tuần tra bãi xe & kiểm soát xuất nhập hàng hóa ban đêm tại mục tiêu S03 – Hòa Bình Mart Cầu Giấy và điều chỉnh ca trực tại S04 – Hòa Bình Mart Quận 7.</p>
        `,
        tableHtml: `
          <table>
            <thead>
              <tr><th>STT</th><th>Mục tiêu / Khu vực</th><th>Thời gian trực</th><th style="text-align:right">Chốt cũ</th><th style="text-align:right">Chốt mới</th><th style="text-align:right">Phí tháng sau ĐC</th></tr>
            </thead>
            <tbody>
              <tr><td>1</td><td>S03 – Hòa Bình Mart Cầu Giấy</td><td>24/24h</td><td class="num">2</td><td class="num">3</td><td class="num">48.000.000 đ</td></tr>
              <tr><td>2</td><td>S04 – Hòa Bình Mart Quận 7</td><td>24/24h</td><td class="num">2</td><td class="num">2</td><td class="num">32.000.000 đ</td></tr>
              <tr><td colspan="5"><strong>Tổng giá trị hợp đồng sau điều chỉnh (12 tháng)</strong></td><td class="num"><strong>960.000.000 đ</strong></td></tr>
            </tbody>
          </table>
          <h3>Điều 2. Hiệu lực phụ lục</h3>
          <p>Phụ lục này là bộ phận không tách rời của Hợp đồng gốc số 02/2026/HĐDV, các điều khoản khác giữ nguyên hiệu lực.</p>
        `,
        leftSigner: { role: "ĐẠI DIỆN BÊN A", org: "Hòa Bình Mart", stampRole: "BÊN THUÊ DỊCH VỤ", name: "Bà Lê Thu Hà" },
        rightSigner: { role: "ĐẠI DIỆN BÊN B", org: company, stampRole: "BÊN CUNG CẤP DV", name: "Ông Nguyễn Minh Đức", hasStamp: true },
      }),
    },
    {
      file: "sc-03-hop-dong-dich-vu-2026-scan.pdf",
      html: buildServiceScanHtml({
        docCode: "03/2026/HĐDV",
        signedLine: "Hôm nay, ngày 21 tháng 06 năm 2026, tại TP. Hồ Chí Minh, hai Bên ký kết hợp đồng cung cấp dịch vụ bảo vệ trường học:",
        customerName: "Trường Quốc tế Ánh Dương (demo)",
        customerAddress: "TP. Thủ Đức, TP. Hồ Chí Minh",
        customerTaxCode: "0300000003",
        customerRep: "Ông Phạm Quốc Bảo – Trưởng P. Hành chính",
        companyName: company,
        companyRep: "Ông Trần Văn Long – Phó GĐ CN HCM",
        effectiveRange: "01/07/2026 – 30/06/2027 (12 tháng)",
        rowsHtml: `
          <tr><td>1</td><td>S05 – Trường Ánh Dương (Cổng chính & Khu lớp học)</td><td>2 chốt × 24/24h</td><td class="num">16.500.000 đ</td><td class="num">33.000.000 đ</td></tr>
          <tr><td>2</td><td>S05 – Tuần tra sân trường & Đưa đón học sinh</td><td>1 chốt hành chính</td><td class="num">12.000.000 đ</td><td class="num">12.000.000 đ</td></tr>
        `,
        totalSummary: "540.000.000 đ",
      }),
    },
    {
      file: "hd-cu-12-2024-an-phu-scan.pdf",
      html: buildServiceScanHtml({
        docCode: "12/2024/HĐDV",
        signedLine: "Hôm nay, ngày 20 tháng 06 năm 2024, tại Hà Nội, hai Bên ký kết hợp đồng cung cấp dịch vụ bảo vệ năm 2024–2025:",
        customerName: "An Phú Land (demo)",
        customerAddress: "Cầu Giấy, Hà Nội",
        customerTaxCode: "0100000001",
        customerRep: "Ông Trần Minh Khôi – Trưởng BQL",
        companyName: company,
        companyRep: "Ông Nguyễn Minh Đức – Giám đốc",
        effectiveRange: "01/07/2024 – 30/06/2025 (12 tháng)",
        rowsHtml: `
          <tr><td>1</td><td>S01 – An Phú Tower (Cầu Giấy, Hà Nội)</td><td>3 chốt × 24/24h</td><td class="num">18.000.000 đ</td><td class="num">54.000.000 đ</td></tr>
          <tr><td>2</td><td>S02 – An Phú Riverside (Long Biên, Hà Nội)</td><td>2 chốt × 24/24h</td><td class="num">18.000.000 đ</td><td class="num">36.000.000 đ</td></tr>
        `,
        totalSummary: "1.080.000.000 đ",
      }),
    },
    {
      file: "hd-cu-08-2025-hoa-binh-scan.pdf",
      html: buildServiceScanHtml({
        docCode: "08/2025/HĐDV",
        signedLine: "Hôm nay, ngày 18 tháng 06 năm 2025, tại Hà Nội, hai Bên ký kết hợp đồng cung cấp dịch vụ bảo vệ năm 2025–2026:",
        customerName: "Hòa Bình Mart (demo)",
        customerAddress: "Hà Nội",
        customerTaxCode: "0100000002",
        customerRep: "Bà Lê Thu Hà – Giám đốc vận hành",
        companyName: company,
        companyRep: "Ông Nguyễn Minh Đức – Giám đốc",
        effectiveRange: "01/07/2025 – 30/06/2026 (12 tháng)",
        rowsHtml: `
          <tr><td>1</td><td>S03 – Hòa Bình Mart Cầu Giấy</td><td>2 chốt × 24/24h</td><td class="num">18.500.000 đ</td><td class="num">37.000.000 đ</td></tr>
          <tr><td>2</td><td>S04 – Hòa Bình Mart Quận 7</td><td>2 chốt × 24/24h</td><td class="num">18.500.000 đ</td><td class="num">37.000.000 đ</td></tr>
        `,
        totalSummary: "888.000.000 đ",
      }),
    },
    {
      file: "hd-dich-vu-bao-ve-an-phu-2025-scan.pdf",
      html: buildServiceScanHtml({
        docCode: "19/2025/HĐDV",
        signedLine: "Hôm nay, ngày 20 tháng 12 năm 2024, tại Hà Nội, hai Bên ký kết hợp đồng cung cấp dịch vụ bảo vệ năm 2025:",
        customerName: "An Phú Land (demo)",
        customerAddress: "Cầu Giấy, Hà Nội",
        customerTaxCode: "0100000001",
        customerRep: "Ông Trần Minh Khôi – Trưởng BQL",
        companyName: company,
        companyRep: "Ông Nguyễn Minh Đức – Giám đốc",
        effectiveRange: "01/01/2025 – 31/12/2025 (12 tháng)",
        rowsHtml: `
          <tr><td>1</td><td>S01 – An Phú Tower (Cầu Giấy, Hà Nội)</td><td>3 chốt × 24/24h</td><td class="num">19.000.000 đ</td><td class="num">57.000.000 đ</td></tr>
          <tr><td>2</td><td>S02 – An Phú Riverside (Long Biên, Hà Nội)</td><td>2 chốt × 24/24h</td><td class="num">19.000.000 đ</td><td class="num">38.000.000 đ</td></tr>
        `,
        totalSummary: "1.140.000.000 đ",
      }),
    },
    {
      file: "hd-lao-dong-mau-scan.pdf",
      html: wrapScanHtml({
        docCode: "105/2025/HĐLĐ",
        title: "HỢP ĐỒNG LAO ĐỘNG",
        subtitle: "(Theo Bộ luật Lao động số 45/2019/QH14 và Thông tư 10/2020/TT-BLĐTBXH)",
        signedLine: "Hôm nay, ngày 02 tháng 01 năm 2025, hai bên thống nhất giao kết Hợp đồng lao động với nội dung chính sau:",
        partyBlockHtml: `
          <div class="party">
            <h2>Bên A: Người sử dụng lao động</h2>
            <p><strong>Doanh nghiệp:</strong> ${company}</p>
            <p><strong>Mã số thuế:</strong> 0108899001</p>
            <p><strong>Đại diện:</strong> Bà Lê Thị Thu Hằng – Trưởng P. Nhân sự</p>
          </div>
          <div class="party">
            <h2>Bên B: Người lao động</h2>
            <p><strong>Họ và tên:</strong> ${emp6.fullName} (Mã ${emp6.code})</p>
            <p><strong>Ngày sinh:</strong> ${formatDate(emp6.dob)} · <strong>CCCD:</strong> ${emp6.idNumber}</p>
            <p><strong>Thường trú:</strong> ${emp6.permanentAddress}</p>
          </div>
        `,
        clausesHtml: `
          <h3>Điều 1. Thời hạn, chức danh và địa điểm làm việc</h3>
          <ul>
            <li>Loại hợp đồng: <strong>Hợp đồng lao động xác định thời hạn</strong> (từ ngày 05/01/2025 đến hết ngày 04/01/2027).</li>
            <li>Chức danh: <strong>Nhân viên bảo vệ</strong> — tuần tra vòng ngoài, kiểm soát sảnh, bãi xe, kho hàng và trực PCCC theo lịch phân ca.</li>
          </ul>
          <h3>Điều 2. Tiền lương, phụ cấp và chế độ bảo hiểm</h3>
        `,
        tableHtml: `
          <table>
            <thead><tr><th>Khoản thu nhập / Chế độ</th><th style="text-align:right">Mức chi trả</th><th>Ghi chú</th></tr></thead>
            <tbody>
              <tr><td>Đơn giá lương giờ làm việc</td><td class="num">42.000 đ/giờ</td><td>Tính trên công thực tế đã duyệt</td></tr>
              <tr><td>Lương cơ bản tham chiếu tháng</td><td class="num">9.800.000 đ</td><td>Định mức 26 công tiêu chuẩn</td></tr>
              <tr><td>Phụ cấp ca đêm, trách nhiệm</td><td class="num">850.000 đ</td><td>Trả cùng kỳ lương ngày 05 hằng tháng</td></tr>
              <tr><td>BHXH, BHYT, BHTN & Đồng phục</td><td class="num">Theo luật định</td><td>Cấp phát đồng phục, công cụ hỗ trợ đầy đủ</td></tr>
            </tbody>
          </table>
        `,
        leftSigner: { role: "NGƯỜI SỬ DỤNG LAO ĐỘNG", org: company, stampRole: "BAN GIÁM ĐỐC / NS", name: "Bà Lê Thị Thu Hằng" },
        rightSigner: { role: "NGƯỜI LAO ĐỘNG", org: emp6.fullName, stampRole: "NGƯỜI LAO ĐỘNG", name: emp6.fullName, hasStamp: false },
      }),
    },
  ];

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const spec of pdfSpecs) {
      await page.setContent(spec.html, { waitUntil: "domcontentloaded" });
      await page.pdf({
        path: path.join(OUT_DIR, spec.file),
        format: "A4",
        printBackground: true,
        margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
      });
    }
  } finally {
    await browser.close();
  }

  console.log(`Generated 2 .docx + ${pdfSpecs.length} .pdf files in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
