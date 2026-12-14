import { beforeEach, describe, expect, it } from "vitest";
import { auditFor } from "@/lib/data/audit";
import { changeOwnPassword, resetUserPassword, signInWithCredentials } from "@/lib/data/auth";
import { buildEmployeeImportTemplateXlsx, commitEmployeeImport, previewEmployeeImport } from "@/lib/data/employee-import";
import { ForbiddenError } from "@/lib/data/errors";
import { laborBookRows, toCsv } from "@/lib/data/labor-book";
import { buildProfileSheets } from "@/lib/data/profiles";
import { autoScheduleWeek, checkFor, getRosterWeek } from "@/lib/data/rosters";
import { docxToMarkdown } from "@/lib/domain/docx-markdown";
import { markdownToDocx, profileSheetsToDocx } from "@/lib/domain/ooxml";
import { canPublish } from "@/lib/domain/shift";
import { buildValidXlsx, parseCsvRows, parseXlsxRows } from "@/lib/domain/spreadsheet";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Các phần bổ sung: sổ lao động, xuất Word, nhập Excel, mật khẩu & xếp ca tự động", () => {
  it("Sổ quản lý lao động: nối lương & nâng bậc cho admin; ẩn lương với nhân sự nhưng giữ ngày nghỉ và giờ làm thêm", () => {
    const db = getDb();
    const nv2 = db.employees.find((e) => e.code === "NV0002")!;
    db.leaveRequests.push({
      id: "lv-test-book",
      employeeId: nv2.id,
      leaveType: "annual",
      startDate: "2026-11-10",
      endDate: "2026-11-11",
      reason: "Nghỉ phép năm",
      status: "approved",
      createdAt: DEMO_NOW,
      decidedBy: U.managerHn,
      decidedAt: DEMO_NOW,
      decisionNote: "Đồng ý",
    });

    const adminRow = laborBookRows(ctxFor(U.admin), { branchId: IDS.branches.hn }).find((r) => r.employeeId === nv2.id)!;
    expect(adminRow.cells[7]).toContain("32.000");
    expect(adminRow.cells[7]).toContain("kỳ 2026-11");
    expect(adminRow.cells[8]).toContain("01/11/2026: 30.000");
    expect(adminRow.cells[8]).toContain("05/12/2026: 32.000");
    expect(adminRow.cells[9]).toBe("2 ngày");
    expect(adminRow.cells[10]).toMatch(/giờ$/);

    const hrRow = laborBookRows(ctxFor(U.hr), { branchId: IDS.branches.hn }).find((r) => r.employeeId === nv2.id)!;
    expect(hrRow.cells[7]).toBe("—");
    expect(hrRow.cells[8]).toBe("—");
    expect(hrRow.cells[9]).toBe("2 ngày");
    expect(hrRow.cells[10]).toMatch(/giờ$/);
  });

  it("Xuất .docx cho hợp đồng Markdown và lý lịch nhân sự", () => {
    const docBuf = markdownToDocx("# HỢP ĐỒNG MẪU\n\nSố: 01/2026/HĐDV\n\n## Điều 1\n\n- Bảo vệ 24/24 giờ\n\n1. Tuân thủ quy trình\n\n| Mục | Giá trị |\n| --- | --- |\n| Phí | 50.000.000 đ |");
    expect(docBuf.subarray(0, 2).toString("ascii")).toBe("PK");
    const parsed = docxToMarkdown(docBuf);
    expect(parsed.markdown).toContain("HỢP ĐỒNG MẪU");
    expect(parsed.markdown).toContain("Bảo vệ 24/24 giờ");
    expect(parsed.markdown).toContain("50.000.000 đ");

    const sheets = buildProfileSheets(ctxFor(U.hr), ["e-0002"]);
    const profileBuf = profileSheetsToDocx(sheets, {
      companyName: "Công ty Dịch vụ Bảo vệ (demo)",
      preparedBy: "Phòng Nhân sự",
      today: "2026-12-10",
      hiddenGroups: ["disciplines"],
      showIdNumber: false,
    });
    expect(profileBuf.subarray(0, 2).toString("ascii")).toBe("PK");
    const profMd = docxToMarkdown(profileBuf).markdown;
    expect(profMd).toContain("LÝ LỊCH TRÍCH NGANG");
    expect(profMd).toContain("NV0002");
    expect(profMd).not.toContain("7. Kỷ luật");
  });

  it("Import Excel (.xlsx & .csv): tạo tệp mẫu, kiểm lỗi từng dòng, nhập hàng loạt và chặn ngoài phạm vi", () => {
    const hr = ctxFor(U.hr);
    const tpl = buildEmployeeImportTemplateXlsx(hr);
    expect(tpl.bytes.subarray(0, 2).toString("ascii")).toBe("PK");
    const rows = parseXlsxRows(tpl.bytes);
    expect(rows).toHaveLength(3);

    const preview = previewEmployeeImport(hr, tpl);
    expect(preview).toMatchObject({ total: 2, validCount: 2, errorCount: 0 });

    // Quản lý chi nhánh Hà Nội không được nhập nhân sự chi nhánh HCM
    const hcmCsv = toCsv(rows[0]!, [rows[1]!.map((c, idx) => (idx === 20 ? "HCM" : c))]);
    expect(parseCsvRows(hcmCsv)).toHaveLength(2);
    const mgrPreview = previewEmployeeImport(ctxFor(U.managerHn), { name: "hcm.csv", bytes: Buffer.from(hcmCsv, "utf8") });
    expect(mgrPreview.errorCount).toBe(1);
    expect(mgrPreview.rows[0]!.errors[0]).toContain("ngoài phạm vi");

    const beforeCount = getDb().employees.length;
    const commit = commitEmployeeImport(hr, tpl);
    expect(commit).toMatchObject({ created: 2, skipped: 0 });
    expect(commit.codes).toHaveLength(2);
    expect(getDb().employees.length).toBe(beforeCount + 2);
    expect(auditFor(getDb(), "employee", "import")).toHaveLength(1);

    // Chạy lại cùng tệp -> bị chặn do trùng CCCD
    const dupPreview = previewEmployeeImport(hr, tpl);
    expect(dupPreview.errorCount).toBe(2);
    expect(buildValidXlsx("Test", [["A"], ["B"]]).subarray(0, 2).toString("ascii")).toBe("PK");
  });

  it("Đổi mật khẩu cá nhân & quản trị đặt lại mật khẩu (scrypt có muối, không lộ mật khẩu vào audit)", () => {
    const mgr = ctxFor(U.managerHn);
    expect(changeOwnPassword(mgr, { currentPassword: "Sai", newPassword: "NewPass@2026", confirmPassword: "NewPass@2026" })).toMatchObject({
      ok: false,
      fieldErrors: { currentPassword: expect.stringContaining("không đúng") },
    });
    expect(changeOwnPassword(mgr, { currentPassword: "Quanly@2026", newPassword: "NewPass@2026", confirmPassword: "NewPass@2026" }).ok).toBe(true);
    expect(signInWithCredentials(getDb(), "quanly.hn", "Quanly@2026", new Date(DEMO_NOW))).toEqual({ ok: false, error: "invalid" });
    expect(signInWithCredentials(getDb(), "quanly.hn", "NewPass@2026", new Date(DEMO_NOW)).ok).toBe(true);

    expect(() => resetUserPassword(ctxFor(U.hr), U.guardS1, { newPassword: "GuardNew@2026" })).toThrow(ForbiddenError);
    expect(resetUserPassword(ctxFor(U.admin), U.guardS1, { newPassword: "GuardNew@2026" }).ok).toBe(true);
    expect(signInWithCredentials(getDb(), "baove.s01", "GuardNew@2026", new Date(DEMO_NOW)).ok).toBe(true);

    const auditBlob = JSON.stringify(getDb().audit);
    expect(auditBlob).not.toContain("NewPass@2026");
    expect(auditBlob).not.toContain("GuardNew@2026");
  });

  it("Xếp ca tự động toàn tuần điền đủ định biên cho tuần trống và công bố được", () => {
    const mgr = ctxFor(U.managerHn);
    const futureWeek = "2026-12-21";
    const before = getRosterWeek(mgr, IDS.sites.s1, futureWeek);
    expect(before.assignments).toHaveLength(0);
    expect(before.gaps.reduce((n, g) => n + g.missing, 0)).toBe(14);

    const res = autoScheduleWeek(mgr, IDS.sites.s1, futureWeek);
    expect(res).toEqual({ ok: true, data: { assigned: 14, unfilled: 0 } });

    const after = getRosterWeek(mgr, IDS.sites.s1, futureWeek);
    expect(after.gaps).toHaveLength(0);
    expect(canPublish(checkFor(getDb(), IDS.sites.s1, futureWeek))).toBe(true);
    expect(after.assignments.every((a) => a.source === "auto")).toBe(true);
  });
});
