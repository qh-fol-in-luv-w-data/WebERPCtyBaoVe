// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatTile, StatTiles } from "@/components/patterns/stat-tile";
import { employeeStats } from "@/app/(admin)/nhan-su/[id]/employee-stats";
import type { EmployeeDetail } from "@/lib/data/employees";

const base = { site: { id: "s-01", name: "An Phú Tower (demo)" }, tenure: "3 năm 2 tháng", certStatus: "valid", guardCert: { expiryDate: "2029-05-01" }, rewards: [{}], disciplines: [] };
const stats = (over: Record<string, unknown> = {}) => employeeStats({ ...base, ...over } as unknown as EmployeeDetail);

describe("StatTile", () => {
  it("là link tới đúng ?tab=, tên đọc được gồm nhãn và giá trị", () => {
    render(<StatTile id="chung-chi" label="Chứng chỉ NVBV" value="Hết hạn 01/05/2029" href="?tab=dao-tao" />);
    const link = screen.getByRole("link", { name: /Chứng chỉ NVBV.*Hết hạn 01\/05\/2029/ });
    expect(link).toHaveAttribute("href", "?tab=dao-tao");
  });
  it("không có href thì không phải link", () => {
    render(<StatTile id="tham-nien" label="Thâm niên" value="3 năm" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("3 năm")).toBeInTheDocument();
  });
  it("không render khi thiếu dữ liệu", () => {
    const { container } = render(<StatTile id="x" label="Đang trực tại" value={null} href="/muc-tieu/x" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("lưới bỏ ô trống và tối đa 4 ô", () => {
    render(<StatTiles items={[1, 2, 3, 4, 5].map((n) => ({ id: `o${n}`, label: `Ô ${n}`, value: n === 2 ? undefined : String(n) }))} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByText("Ô 2")).not.toBeInTheDocument();
  });
});

describe("employeeStats", () => {
  const tile = (list: ReturnType<typeof stats>, id: string) => list.find((t) => t.id === id);
  it("đúng 4 ô theo spec, ô chứng chỉ dẫn tới tab Đào tạo", () => {
    const list = stats();
    expect(list.map((t) => t.label)).toEqual(["Đang trực tại", "Thâm niên", "Chứng chỉ NVBV", "Khen thưởng · kỷ luật"]);
    expect(tile(list, "chung-chi")).toMatchObject({ href: "?tab=dao-tao", tone: "default", value: "Hết hạn 01/05/2029" });
    expect(tile(list, "khen-thuong-ky-luat")).toMatchObject({ href: "?tab=khen-thuong-ky-luat", value: "1 · 0" });
    expect(tile(list, "tham-nien")!.href).toBeUndefined();
  });
  it("tone warning khi sắp hết hạn, danger khi đã hết hạn", () => {
    expect(tile(stats({ certStatus: "expiring" }), "chung-chi")!.tone).toBe("warning");
    expect(tile(stats({ certStatus: "expired" }), "chung-chi")!.tone).toBe("danger");
  });
  it("không có chứng chỉ hoặc chưa điều động thì ô đó không có giá trị", () => {
    const list = stats({ guardCert: null, certStatus: "none", site: null });
    render(<StatTiles items={list} />);
    expect(screen.queryByText("Chứng chỉ NVBV")).not.toBeInTheDocument();
    expect(screen.queryByText("Đang trực tại")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
