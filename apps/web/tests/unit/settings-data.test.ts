import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { addHoliday, getCompany, removeHoliday, saveBranch, saveShiftTemplate, setBranchActive, setShiftTemplateActive, SHIFT_TEMPLATE_USED_MESSAGE, updateCompany } from "@/lib/data/settings";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Cài đặt (H-7)", () => {
  it("đổi tên công ty thì getCompany trả tên mới; chỉ quản trị sửa được", () => {
    const res = updateCompany(ctxFor(U.admin), { name: "Công ty Bảo vệ Mới", hotline: "1900 1234", defaultGraceMinutes: "15" });
    expect(res.ok).toBe(true);
    expect(getCompany(getDb())).toEqual({ name: "Công ty Bảo vệ Mới", hotline: "1900 1234", defaultGraceMinutes: 15 });
    expect(() => updateCompany(ctxFor(U.hr), { name: "X", hotline: "", defaultGraceMinutes: "1" })).toThrow(ForbiddenError);
  });

  it("ngày lễ: thêm ngày tương lai, không thêm trùng, không xóa ngày đã qua", () => {
    const ctx = ctxFor(U.admin);
    expect(addHoliday(ctx, { date: "2026-12-01", name: "Ngày đã qua" })).toMatchObject({ ok: false, fieldErrors: { date: "Chỉ thêm ngày lễ trong tương lai" } });
    expect(addHoliday(ctx, { date: "2026-12-24", name: "Nghỉ cuối năm" }).ok).toBe(true);
    expect(addHoliday(ctx, { date: "2026-12-24", name: "Lần hai" }).ok).toBe(false);
    expect(removeHoliday(ctx, "2026-12-24").ok).toBe(true);
    getDb().holidays.push({ date: "2026-09-02", name: "Quốc khánh" });
    expect(removeHoliday(ctx, "2026-09-02")).toEqual({ ok: false, error: "Không xóa ngày lễ đã qua: công đã tính theo ngày này." });
  });

  it("ca mẫu đã dùng không đổi giờ được, đổi tên được; ca mới thêm được; ngừng dùng", () => {
    const ctx = ctxFor(U.admin);
    const t = getDb().shiftTemplates.find((x) => x.id === DOT3.shiftTemplates.d12)!;
    expect(saveShiftTemplate(ctx, { name: t.name, startTime: "07:00", endTime: t.endTime, breakMinutes: String(t.breakMinutes) }, t.id)).toEqual({ ok: false, error: SHIFT_TEMPLATE_USED_MESSAGE });
    expect(saveShiftTemplate(ctx, { name: "Ca ngày 12 giờ", startTime: t.startTime, endTime: t.endTime, breakMinutes: String(t.breakMinutes) }, t.id).ok).toBe(true);
    const added = saveShiftTemplate(ctx, { code: "CA-T10", name: "Ca trưa", startTime: "10:00", endTime: "18:00", breakMinutes: "30" });
    expect(added.ok).toBe(true);
    const n = getDb().shiftTemplates.find((x) => added.ok && x.id === added.data.id)!;
    expect(n).toMatchObject({ isOvernight: false, active: true });
    expect(saveShiftTemplate(ctx, { name: "Ca trưa", startTime: "22:00", endTime: "06:00", breakMinutes: "0" }, n.id).ok).toBe(true);
    expect(n.isOvernight).toBe(true);
    expect(setShiftTemplateActive(ctx, n.id, false).ok).toBe(true);
    expect(n.active).toBe(false);
  });

  it("chi nhánh: sửa thông tin; không tắt chi nhánh còn mục tiêu hoạt động", () => {
    const ctx = ctxFor(U.admin);
    expect(saveBranch(ctx, IDS.branches.hn, { name: "Chi nhánh Hà Nội 1", address: "Cầu Giấy, Hà Nội", phone: "024 0000 0001" }).ok).toBe(true);
    expect(getDb().branches.find((b) => b.id === IDS.branches.hn)!.name).toBe("Chi nhánh Hà Nội 1");
    expect(setBranchActive(ctx, IDS.branches.hn, false).ok).toBe(false);
  });
});
