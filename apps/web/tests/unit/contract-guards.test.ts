import { beforeEach, describe, expect, it } from "vitest";
import { getServiceContract, listContracts, saveServiceContract, setServiceContractStatus } from "@/lib/data/contracts";
import { generateDocument, PLACEHOLDER_LABEL, prefillValues, saveTemplateDraft } from "@/lib/data/contract-templates";
import { DocxError, readZipEntry } from "@/lib/domain/docx-markdown";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("contract guards (Ruling 3-2, projectSites, zip bounds, templates)", () => {
  it("Ruling 3-2: HĐ đang hiệu lực chặn sửa trường chính, cho sửa tiêu đề/báo trước/tự gia hạn; đã chấm dứt chặn hết", () => {
    const ctx = ctxFor(U.managerHn);
    const active = getServiceContract(ctx, DOT3.serviceContracts.c1);
    expect(active.can).toMatchObject({ edit: true, editCore: false });
    const baseInput = {
      contractNo: active.contract.contractNo, title: active.contract.title, customerId: active.contract.customerId,
      projectIds: active.contract.projectIds, signedDate: active.contract.signedDate ?? "", effectiveFrom: active.contract.effectiveFrom,
      effectiveTo: active.contract.effectiveTo ?? "", valueVnd: String(active.contract.valueVnd ?? ""), autoRenew: active.contract.autoRenew ? "co" : "khong", noticeDays: String(active.contract.noticeDays),
    };
    expect(saveServiceContract(ctx, { ...baseInput, valueVnd: "999999999" }, active.contract.id)).toMatchObject({
      ok: false, error: expect.stringContaining("phụ lục"),
    });
    expect(saveServiceContract(ctx, { ...baseInput, title: "Dịch vụ bảo vệ cập nhật", noticeDays: "45", autoRenew: "co" }, active.contract.id).ok).toBe(true);
    expect(active.contract.noticeDays).toBe(45);
    expect(active.contract.autoRenew).toBe(true);

    expect(setServiceContractStatus(ctx, active.contract.id, "terminated").ok).toBe(true);
    expect(saveServiceContract(ctx, baseInput, active.contract.id)).toMatchObject({ ok: false, error: expect.stringContaining("chấm dứt") });
    expect(generateDocument(ctx, { templateId: DOT3.templates.service, contractType: "service", contractId: active.contract.id, values: {} })).toMatchObject({
      ok: false, error: expect.stringContaining("chấm dứt"),
    });
  });

  it("getServiceContract lấy mục tiêu qua projectSites và listContracts lọc theo ctx.scope", () => {
    const db = getDb();
    db.assignments = [];
    const detail = getServiceContract(ctxFor(U.admin), DOT3.serviceContracts.c1);
    expect(detail.projects.some((p) => p.sites.length > 0)).toBe(true);

    const hcmScoped = { ...ctxFor(U.admin), scope: { type: "branch" as const, branchId: IDS.branches.hcm } };
    expect(listContracts(hcmScoped, { tab: "dich-vu" }).map((r) => r.id)).toEqual([DOT3.serviceContracts.c3]);
  });

  it("mẫu HĐ lao động điền sẵn ho_ten, ngay_sinh, so_cccd nhưng không lộ muc_luong", () => {
    const db = getDb();
    const lc = db.laborContracts[0]!;
    const pre = prefillValues(ctxFor(U.hr), DOT3.templates.labor, { type: "labor", id: lc.id });
    expect(pre.find((f) => f.key === "ho_ten")!.locked).toBe(true);
    expect(pre.find((f) => f.key === "ngay_sinh")!.locked).toBe(true);
    expect(pre.find((f) => f.key === "so_cccd")!.locked).toBe(true);
    expect(pre.find((f) => f.key === "muc_luong")).toMatchObject({ locked: false, value: "" });
    expect(PLACEHOLDER_LABEL.muc_luong).toBe("Mức lương");

    // Mẫu chưa dùng sửa tại chỗ
    const d = saveTemplateDraft(ctxFor(U.hr), { name: "Bản v2 mới", body: "# MẪU MỚI\n\nNội dung {{so_hop_dong}}." }, DOT3.templates.serviceDraft);
    expect(d).toMatchObject({ ok: true, data: { created: false } });
  });

  it("readZipEntry chặn tệp có csize vượt kích thước buffer", () => {
    const name = Buffer.from("word/document.xml");
    const buf = Buffer.alloc(100);
    // local header tại offset 0
    buf.writeUInt32LE(0x04034b50, 0);
    buf.writeUInt16LE(name.length, 26);
    // central directory tại offset 30
    buf.writeUInt32LE(0x02014b50, 30);
    buf.writeUInt16LE(0, 40);
    buf.writeUInt32LE(9999, 50); // csize > buf.length
    buf.writeUInt32LE(10, 54);
    buf.writeUInt16LE(name.length, 58);
    buf.writeUInt32LE(0, 72);
    name.copy(buf, 76);
    // EOCD tại offset 76 + name.length -> wait put at end: 100 - 22 = 78, shift CD: easier to allocate larger
    const big = Buffer.alloc(200);
    buf.copy(big, 0, 0, 76);
    name.copy(big, 76);
    const eocd = 150;
    big.writeUInt32LE(0x06054b50, eocd);
    big.writeUInt16LE(1, eocd + 10);
    big.writeUInt32LE(30, eocd + 16);
    expect(() => readZipEntry(big, "word/document.xml")).toThrow(DocxError);
  });
});
