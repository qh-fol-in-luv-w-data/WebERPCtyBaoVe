import { beforeEach, describe, expect, it } from "vitest";
import { createLaborContract, getDocument, getDocumentFile, uploadScan, uploadWord } from "@/lib/data/contracts";
import { ForbiddenError } from "@/lib/data/errors";
import { extractContractMetadata } from "@/lib/domain/contract-extract";
import { parseMarkdown } from "@/lib/domain/markdown";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { sampleDocx } from "./docx-fixture";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Nhập hợp đồng cũ: trích xuất, Markdown, lưu tệp scan & đối chiếu", () => {
  it("extractContractMetadata trích đúng HĐ dịch vụ tiếng Việt & bỏ qua placeholder", () => {
    const md = [
      "# HỢP ĐỒNG DỊCH VỤ BẢO VỆ",
      "Số: 18/2025/HĐDV",
      "Hôm nay, ngày 05 tháng 01 năm 2025, chúng tôi gồm:",
      "**Bên A:** Công ty Cổ phần An Phú – MST: 0102030405",
      "## Điều 1. Thời hạn",
      "Hợp đồng có hiệu lực từ ngày 10/01/2025 đến hết ngày 09/01/2026.",
      "## Điều 2. Giá trị",
      "Tổng giá trị hợp đồng: 1.250.000.000 đồng.",
    ].join("\n\n");
    const ex = extractContractMetadata(md);
    expect(ex).toMatchObject({
      contractTypeHint: "service",
      contractNo: "18/2025/HĐDV",
      title: "HỢP ĐỒNG DỊCH VỤ BẢO VỆ",
      signedDate: "2025-01-05",
      effectiveFrom: "2025-01-10",
      effectiveTo: "2026-01-09",
      valueVnd: 1_250_000_000,
      taxCode: "0102030405",
      partyName: "Công ty Cổ phần An Phú",
    });
    expect(ex.fieldsFound.length).toBeGreaterThanOrEqual(5);

    const tpl = extractContractMetadata("# HỢP ĐỒNG LAO ĐỘNG\n\nSố: {{so_hop_dong}}\n\nNgười lao động: Nguyễn Văn A - CCCD: 001095001234\n\nLoại hợp đồng: không xác định thời hạn\n\nTổng giá trị: 540 triệu");
    expect(tpl.contractTypeHint).toBe("labor");
    expect(tpl.laborTypeHint).toBe("indefinite");
    expect(tpl.contractNo).toBeNull();
    expect(tpl.idNumber).toBe("001095001234");
    expect(tpl.valueVnd).toBe(540_000_000);
    expect(extractContractMetadata("Tổng giá trị hợp đồng: 850.000.000 đ.").valueVnd).toBe(850_000_000);
  });

  it("parseMarkdown hỗ trợ danh sách đánh số (ol) và đường kẻ ngang (hr)", () => {
    const blocks = parseMarkdown("## Điều 1\n\n1. Khoản một\n2. Khoản hai\n\n---\n\nĐoạn cuối");
    expect(blocks.map((b) => b.t)).toEqual(["h", "ol", "hr", "p"]);
    expect(blocks[1]).toMatchObject({ t: "ol", items: [{ level: 0, content: [{ text: "Khoản một" }] }, { level: 0, content: [{ text: "Khoản hai" }] }] });
  });

  it("lưu tệp nhị phân bản scan/Word, kiểm quyền đọc & gắn siblingScans để đối chiếu", () => {
    const db = getDb();
    // Bản scan seed phải có PDF %PDF-1.4 sẵn
    const seededScan = getDocumentFile(ctxFor(U.managerHn), `cd-${DOT3.serviceContracts.c2}-scan`);
    expect(seededScan.mime).toBe("application/pdf");
    expect(seededScan.bytes.toString("ascii", 0, 8)).toBe("%PDF-1.4");

    // Lưu scan & Word mới cho c1, xác nhận siblingScans và phân quyền theo chi nhánh / HĐ lao động
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF", "ascii");
    const upScan = uploadScan(ctxFor(U.managerHn), { type: "service", id: DOT3.serviceContracts.c1 }, { name: "c1-scan.pdf", bytes: pdf }, { title: "Bản scan đối chiếu", kind: "main" });
    expect(upScan.ok).toBe(true);
    const upWord = uploadWord(ctxFor(U.managerHn), { type: "service", id: DOT3.serviceContracts.c1 }, { name: "c1.docx", bytes: sampleDocx() }, { title: "HĐ Word đã ký", kind: "main" });
    expect(upWord.ok).toBe(true);
    if (!upWord.ok || !upScan.ok) return;

    const docDetail = getDocument(ctxFor(U.managerHn), upWord.data.id);
    expect(docDetail.hasFileData).toBe(true);
    expect(docDetail.siblingScans).toHaveLength(1);
    expect(docDetail.siblingScans[0]!.fileUrl).toBe(`/api/hop-dong/tep/${upScan.data.id}`);

    // Kế toán không đọc được bản scan HĐ lao động; nhân sự cùng công ty mở được
    const lc = db.laborContracts[0]!;
    const labScan = uploadScan(ctxFor(U.hr), { type: "labor", id: lc.id }, { name: "ld.pdf", bytes: pdf }, { title: "Scan HĐLĐ", kind: "main" });
    expect(labScan.ok).toBe(true);
    if (labScan.ok) {
      expect(() => getDocumentFile(ctxFor(U.accountant), labScan.data.id)).toThrow(ForbiddenError);
      expect(getDocumentFile(ctxFor(U.hr), labScan.data.id).mime).toBe("application/pdf");
    }
  });

  it("createLaborContract tạo HĐ lao động cũ hợp lệ và chặn trùng số / ngoài phạm vi", () => {
    const hr = ctxFor(U.hr);
    const res = createLaborContract(hr, {
      contractNo: "99/2024/HĐLĐ",
      employeeId: "e-0002",
      laborType: "definite",
      signedDate: "2024-01-02",
      effectiveFrom: "2024-01-05",
      effectiveTo: "2025-01-04",
      noticeDays: "30",
    });
    expect(res.ok).toBe(true);
    expect(createLaborContract(hr, {
      contractNo: "99/2024/HĐLĐ",
      employeeId: "e-0002",
      laborType: "definite",
      signedDate: "2024-01-02",
      effectiveFrom: "2024-01-05",
      effectiveTo: "2025-01-04",
      noticeDays: "30",
    })).toMatchObject({ ok: false, fieldErrors: { contractNo: expect.stringContaining("đã có") } });
  });
});
