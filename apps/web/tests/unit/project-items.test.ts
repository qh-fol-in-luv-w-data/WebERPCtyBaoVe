import { describe, expect, it } from "vitest";
import { hasActiveProject, projectItems } from "@/app/(admin)/muc-tieu/[id]/project-items";
import type { Project } from "@/lib/domain/types";

const placeholder = { id: "", name: "—", startDate: "", endDate: null, serviceType: "" } as unknown as Project;

describe("projectItems", () => {
  it("dự án giả (id rỗng) hiện 'Chưa có dự án hiệu lực', không có NaN", () => {
    expect(hasActiveProject(placeholder)).toBe(false);
    const items = projectItems(placeholder);
    expect(items).toEqual([{ label: "Dự án", value: "Chưa có dự án hiệu lực" }]);
    expect(JSON.stringify(items)).not.toContain("NaN");
  });
  it("dự án thật hiện tên và thời gian", () => {
    const p = { id: "p1", name: "DA (demo)", startDate: "2026-01-05", endDate: null, serviceType: "Bảo vệ" } as unknown as Project;
    expect(projectItems(p)[2]?.value).toBe("05/01/2026 – không thời hạn");
  });
});
