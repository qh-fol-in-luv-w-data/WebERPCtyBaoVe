import { describe, expect, it } from "vitest";
import { BUILT_BATCH, NAV, splitProposed, toNavData, visibleNav } from "@/components/shell/nav-config";

describe("splitProposed (Q25)", () => {
  it("đợt 3 đã dựng: không còn mục gập; 4 mục đề xuất ở lại nhóm chính, giữ cờ proposed", () => {
    expect(BUILT_BATCH).toBe(3);
    const { main, proposed } = splitProposed(toNavData(NAV));
    expect(proposed).toEqual([]);
    expect(main.flatMap((g) => g.items).filter((i) => i.proposed).map((i) => i.title)).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
    expect(main.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Ca & công", "Khách hàng", "Hệ thống"]);
  });
  it("mục đề xuất của đợt sau vẫn gập vào Sắp triển khai", () => {
    const groups = [{ label: "X", items: [{ title: "Sau", href: "/sau", proposed: true, batch: 4 as unknown as 3 }, { title: "Có", href: "/co", batch: 1 as const }] }];
    const { main, proposed } = splitProposed(groups);
    expect(proposed.map((i) => i.title)).toEqual(["Sau"]);
    expect(main[0]!.items.map((i) => i.title)).toEqual(["Có"]);
  });
  it("theo quyền: kế toán thấy Lương; chỉ huy không thấy Lương", () => {
    const titles = (role: "accountant" | "site_commander") => splitProposed(toNavData(visibleNav({ role }))).main.flatMap((g) => g.items.map((i) => i.title));
    expect(titles("accountant")).toContain("Lương");
    expect(titles("site_commander")).not.toContain("Lương");
    expect(titles("site_commander")).toContain("Phân ca");
  });
});
