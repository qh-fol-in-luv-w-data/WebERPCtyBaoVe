import { beforeEach, describe, expect, it } from "vitest";
import { approveTemplate, generateDocument, prefillValues, saveTemplateDraft } from "@/lib/data/contract-templates";
import { approveDocument, getDocument } from "@/lib/data/contracts";
import { ForbiddenError } from "@/lib/data/errors";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, TP = DOT3.templates, SC = DOT3.serviceContracts;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Mẫu hợp đồng và soạn từ mẫu", () => {
  it("H4: sửa mẫu đã duyệt tạo v2 nháp; chỉ quản trị duyệt; v1 chuyển Ngừng dùng", () => {
    const db = getDb();
    const v1 = db.contractTemplates.find((t) => t.id === TP.labor)!;
    const body = `${v1.body}\nĐiều bổ sung: {{dieu_bo_sung}}\n`;
    const res = saveTemplateDraft(ctxFor(U.hr), { name: v1.name, body }, v1.id);
    expect(res).toMatchObject({ ok: true, data: { version: 2, created: true } });
    const v2 = db.contractTemplates.find((t) => res.ok && t.id === res.data.id)!;
    expect(v2).toMatchObject({ code: "TPL-HDLD", status: "draft" });
    expect(v2.placeholders).toContain("dieu_bo_sung");
    expect(v1.status).toBe("legal_approved");
    expect(v1.body).not.toContain("dieu_bo_sung");
    expect(saveTemplateDraft(ctxFor(U.hr), { name: v1.name, body }, v1.id)).toEqual({ ok: false, error: "Mẫu TPL-HDLD đang có bản nháp v2. Sửa bản nháp đó." });

    expect(() => approveTemplate(ctxFor(U.hr), v2.id)).toThrow(ForbiddenError);
    expect(approveTemplate(ctxFor(U.admin), v2.id).ok).toBe(true);
    expect(v2.status).toBe("legal_approved");
    expect(v1.status).toBe("retired");
  });

  it("H5: điền sẵn khóa hệ thống chỉ đọc; còn chỗ trống thì lưu nháp được nhưng không duyệt; người soạn không tự duyệt", () => {
    const mgr = ctxFor(U.managerHn);
    const pre = prefillValues(mgr, TP.service, { type: "service", id: SC.draft });
    const c01 = getDb().customers[0]!;
    expect(pre.find((p) => p.key === "ten_khach_hang")).toMatchObject({ value: c01.name, locked: true });
    expect(pre.find((p) => p.key === "gia_tri_hop_dong")).toMatchObject({ value: "", locked: false });

    const values = Object.fromEntries(pre.map((p) => [p.key, p.locked ? "ghi đè không được" : ""]));
    values.ngay_ky = "20/12/2026";
    const res = generateDocument(mgr, { templateId: TP.service, contractType: "service", contractId: SC.draft, values });
    expect(res).toMatchObject({ ok: true, data: { missing: ["gia_tri_hop_dong"] } });
    const id = res.ok ? res.data.id : "";
    const doc = getDb().contractDocuments.find((d) => d.id === id)!;
    expect(doc).toMatchObject({ source: "generated", status: "draft", kind: "main", templateId: TP.service });
    expect(doc.contentMarkdown).toContain(c01.name);
    expect(doc.contentMarkdown).not.toContain("ghi đè không được");

    expect(approveDocument(ctxFor(U.admin), id)).toEqual({ ok: false, error: "Còn 1 chỗ chưa điền: {{gia_tri_hop_dong}}" });
    expect(getDocument(ctxFor(U.admin), id).can.print).toBe(false);

    const ok = generateDocument(mgr, { templateId: TP.service, contractType: "service", contractId: SC.draft, values: { ...values, gia_tri_hop_dong: "500.000.000 ₫" } });
    const id2 = ok.ok ? ok.data.id : "";
    expect(ok.ok && ok.data.missing).toEqual([]);
    expect(approveDocument(mgr, id2)).toEqual({ ok: false, error: "Người soạn không tự duyệt được. Nhờ người khác duyệt." });
    expect(approveDocument(ctxFor(U.admin), id2).ok).toBe(true);
    const d2 = getDocument(ctxFor(U.admin), id2);
    expect(d2.doc.status).toBe("approved");
    expect(d2.can.print).toBe(true);
    expect(d2.doc.contentMarkdown).not.toContain("{{");
  });

  it("chỉ soạn được từ mẫu đã duyệt, đúng loại hợp đồng", () => {
    const mgr = ctxFor(U.managerHn);
    expect(() => prefillValues(mgr, TP.serviceDraft, { type: "service", id: SC.c1 })).toThrow("Chỉ soạn được từ mẫu đã duyệt pháp chế.");
    expect(() => prefillValues(mgr, TP.labor, { type: "service", id: SC.c1 })).toThrow("Mẫu không dùng cho loại hợp đồng này.");
    expect(() => generateDocument(ctxFor(U.accountant), { templateId: TP.service, contractType: "service", contractId: SC.c1, values: {} })).toThrow(ForbiddenError);
  });
});
