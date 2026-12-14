import { describe, expect, it } from "vitest";
import { contractPhase, fillTemplate, placeholdersOf, reminderDate } from "@/lib/domain/contract";

describe("hợp đồng", () => {
  it("ngày nhắc và trạng thái hiển thị", () => {
    expect(reminderDate("2027-01-31", 30)).toBe("2027-01-01");
    expect(reminderDate(null, 30)).toBeNull();
    const c = { status: "active" as const, effectiveTo: "2027-01-31", noticeDays: 30 };
    expect(contractPhase(c, "2026-12-31")).toBe("active");
    expect(contractPhase(c, "2027-01-01")).toBe("expiring");
    expect(contractPhase(c, "2027-02-01")).toBe("expired");
    expect(contractPhase({ ...c, effectiveTo: null }, "2030-01-01")).toBe("active");
    expect(contractPhase({ ...c, status: "terminated" }, "2026-12-31")).toBe("terminated");
  });
  it("điền mẫu và báo khóa còn thiếu", () => {
    const body = "Bên B: {{ten_nhan_vien}}, sinh ngày {{ ngay_sinh }}. Lương {{muc_luong}} – {{ten_nhan_vien}}";
    expect(placeholdersOf(body)).toEqual(["ten_nhan_vien", "ngay_sinh", "muc_luong"]);
    expect(fillTemplate(body, { ten_nhan_vien: "Nguyễn Văn A", ngay_sinh: "01/01/1990", muc_luong: " " }))
      .toEqual({ text: "Bên B: Nguyễn Văn A, sinh ngày 01/01/1990. Lương {{muc_luong}} – Nguyễn Văn A", missing: ["muc_luong"] });
  });
});
