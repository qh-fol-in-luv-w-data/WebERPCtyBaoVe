import { beforeEach, describe, expect, it } from "vitest";
import { getLaborContract, getServiceContract, listContracts, setServiceContractStatus, uploadScan, uploadWord } from "@/lib/data/contracts";
import { ForbiddenError } from "@/lib/data/errors";
import { sha256Hex } from "@/lib/mock/photo";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { sampleDocx } from "./docx-fixture";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Hợp đồng: kho, tải lên, quyền", () => {
  it("H1: tải .docx → văn bản upload_word v1 có Markdown, cảnh báo ảnh, SHA-256 đúng; tệp sai bị chặn", () => {
    const ctx = ctxFor(U.hr);
    const lc = getDb().laborContracts.find((c) => c.status === "active")!;
    const bytes = sampleDocx();
    const res = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "hdld-ky.docx", bytes }, { title: "Hợp đồng đã ký", kind: "main" });
    expect(res.ok).toBe(true);
    const doc = getDb().contractDocuments.find((d) => res.ok && d.id === res.data.id)!;
    expect(doc).toMatchObject({ source: "upload_word", version: 1, status: "approved", contractType: "labor" });
    expect(doc.contentMarkdown).toContain("# HỢP ĐỒNG DỊCH VỤ BẢO VỆ");
    expect(doc.warnings).toEqual(["Bỏ qua 1 hình ảnh (xem ở tệp gốc)."]);
    expect(doc.file).toEqual({ name: "hdld-ky.docx", sizeBytes: bytes.length, sha256: sha256Hex(bytes) });

    const again = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "hdld-ky.docx", bytes }, { title: "Hợp đồng đã ký", kind: "main" });
    expect(again.ok && getDb().contractDocuments.find((d) => d.id === again.data.id)!.version).toBe(2);

    const big = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "lon.docx", bytes: Buffer.alloc(5 * 1024 * 1024 + 1) }, { title: "Tệp lớn", kind: "annex" });
    expect(big).toEqual({ ok: false, error: "Tệp Word tối đa 5 MB." });
    const notZip = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "hong.docx", bytes: Buffer.from("không phải zip") }, { title: "Tệp hỏng", kind: "annex" });
    expect(notZip.ok).toBe(false);
    expect(!notZip.ok && notZip.error).toMatch(/tệp|Word/i);
    expect(uploadWord(ctx, { type: "labor", id: lc.id }, { name: "cu.doc", bytes }, { title: "Tệp cũ", kind: "annex" }).ok).toBe(false);
  });

  it("H2: bản scan chỉ lưu thông tin tệp, không có nội dung", () => {
    const ctx = ctxFor(U.managerHn);
    const bytes = Buffer.from("%PDF-1.4 demo");
    const res = uploadScan(ctx, { type: "service", id: DOT3.serviceContracts.c1 }, { name: "hd-ky.pdf", bytes }, { title: "Bản scan có chữ ký", kind: "main" });
    expect(res.ok).toBe(true);
    const doc = getDb().contractDocuments.find((d) => res.ok && d.id === res.data.id)!;
    expect(doc).toMatchObject({ source: "upload_scan", contentMarkdown: null, file: { name: "hd-ky.pdf", sizeBytes: bytes.length, sha256: sha256Hex(bytes) } });
    expect(uploadScan(ctx, { type: "service", id: DOT3.serviceContracts.c1 }, { name: "a.exe", bytes }, { title: "Tệp lạ", kind: "annex" })).toEqual({ ok: false, error: "Bản scan nhận PDF, JPG hoặc PNG." });
  });

  it("H6: tìm không dấu trong nội dung Markdown, có dòng ngữ cảnh", () => {
    const rows = listContracts(ctxFor(U.managerHn), { tab: "dich-vu", q: "dieu khoan thanh toan" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]!.match).toContain("điều khoản thanh toán");
    expect(listContracts(ctxFor(U.managerHn), { tab: "dich-vu", q: "khong co cum nay" })).toEqual([]);
  });

  it("H8: kế toán không thấy HĐ lao động ở danh sách, tìm kiếm hay chi tiết", () => {
    const ctx = ctxFor(U.accountant);
    const lc = getDb().laborContracts[0]!;
    expect(listContracts(ctx, { tab: "sap-het-han" }).some((r) => r.type === "labor")).toBe(false);
    expect(listContracts(ctx, { tab: "dich-vu", q: lc.contractNo }).some((r) => r.type === "labor")).toBe(false);
    expect(() => listContracts(ctx, { tab: "lao-dong" })).toThrow(ForbiddenError);
    expect(() => getLaborContract(ctx, lc.id)).toThrow(ForbiddenError);
    expect(listContracts(ctxFor(U.hr), { tab: "lao-dong", q: lc.contractNo }).map((r) => r.id)).toContain(lc.id);
    expect(() => getServiceContract(ctxFor(U.hr), DOT3.serviceContracts.c1)).toThrow(ForbiddenError);
  });

  it("H3: hết effectiveTo hôm qua thì hiện Hết hạn dù status còn active; sắp hết hạn tính từ ngày nhắc", () => {
    const db = getDb();
    const sc = db.serviceContracts.find((c) => c.id === DOT3.serviceContracts.c2)!;
    sc.effectiveTo = "2026-12-09";
    const ctx = ctxFor(U.admin);
    expect(getServiceContract(ctx, sc.id).phase).toBe("expired");
    expect(sc.status).toBe("active");
    expect(getServiceContract(ctx, DOT3.serviceContracts.c1).phase).toBe("expiring");
    const tab = listContracts(ctx, { tab: "sap-het-han" });
    expect(tab.map((r) => r.type).sort()).toEqual(["labor", "service"]);
  });

  it("đưa HĐ nháp vào hiệu lực cần văn bản chính đã duyệt", () => {
    const ctx = ctxFor(U.managerHn);
    expect(setServiceContractStatus(ctx, DOT3.serviceContracts.draft, "active")).toEqual({ ok: false, error: "Cần văn bản hợp đồng chính đã duyệt trước khi đưa vào hiệu lực." });
    uploadScan(ctx, { type: "service", id: DOT3.serviceContracts.draft }, { name: "ky.pdf", bytes: Buffer.from("x") }, { title: "Hợp đồng đã ký", kind: "main" });
    expect(setServiceContractStatus(ctx, DOT3.serviceContracts.draft, "active").ok).toBe(true);
    expect(getDb().audit.at(-1)!.action).toBe("contract.service.activate");
  });
});
