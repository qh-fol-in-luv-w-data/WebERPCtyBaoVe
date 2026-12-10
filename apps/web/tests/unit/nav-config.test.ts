import { describe, expect, it } from "vitest";
import { findNav, NAV, visibleNav } from "@/components/shell/nav-config";

describe("nav-config", () => {
  it("có đúng 6 nhóm theo spec", () => {
    expect(NAV.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Ca & công", "Khách hàng", "Hệ thống"]);
  });
  it("chỉ huy mục tiêu không thấy Lương, Hợp đồng, Hệ thống", () => {
    const titles = visibleNav({ role: "site_commander" }).flatMap((g) => g.items.map((i) => i.title));
    expect(titles).toContain("Giám sát tuần tra");
    expect(titles).not.toContain("Lương");
    expect(titles).not.toContain("Hợp đồng");
    expect(visibleNav({ role: "site_commander" }).map((g) => g.label)).not.toContain("Hệ thống");
  });
  it("mục R8–R10 gắn nhãn đề xuất", () => {
    const proposed = NAV.flatMap((g) => g.items).filter((i) => i.proposed).map((i) => i.title);
    expect(proposed).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
  });
  it("findNav khớp tiền tố dài nhất", () => {
    expect(findNav("/nhan-su/ly-lich")?.title).toBe("Lý lịch");
    expect(findNav("/nhan-su/e-0001")?.title).toBe("Hồ sơ nhân sự");
  });
});
