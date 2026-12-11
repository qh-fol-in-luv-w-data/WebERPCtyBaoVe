import { describe, expect, it } from "vitest";
import { NAV, splitProposed, toNavData, visibleNav } from "@/components/shell/nav-config";

describe("splitProposed", () => {
  it("gom mọi mục đề xuất vào một nhóm, giữ thứ tự", () => {
    const { main, proposed } = splitProposed(toNavData(NAV));
    expect(proposed.map((i) => i.title)).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
    expect(main.flatMap((g) => g.items).some((i) => i.proposed)).toBe(false);
  });
  it("bỏ nhóm chỉ có mục đề xuất (Ca & công), giữ route", () => {
    const { main, proposed } = splitProposed(toNavData(NAV));
    expect(main.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Khách hàng", "Hệ thống"]);
    expect(proposed.find((i) => i.title === "Lương")?.href).toBe("/luong");
  });
  it("theo quyền: chỉ huy không có Lương, Hợp đồng trong nhóm đề xuất", () => {
    const { proposed } = splitProposed(toNavData(visibleNav({ role: "site_commander" })));
    expect(proposed.map((i) => i.title)).not.toContain("Lương");
    expect(proposed.map((i) => i.title)).not.toContain("Hợp đồng");
  });
});
