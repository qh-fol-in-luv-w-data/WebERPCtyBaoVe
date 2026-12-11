// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/patterns/data-table";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), usePathname: () => "/x", useSearchParams: () => new URLSearchParams() }));

interface Row { id: string; name: string; n: number }
const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: "name", header: "Tên", meta: { label: "Tên" } },
  { accessorKey: "n", header: "Số lượng", meta: { label: "Số lượng", numeric: true } },
];

describe("DataTable cột số", () => {
  it("tiêu đề và ô của cột numeric cùng căn phải; cột thường không", () => {
    render(<DataTable<Row> tableId="n" data={[{ id: "a", name: "A", n: 5 }]} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm"/>,
      { wrapper: withNuqsTestingAdapter({ searchParams: "" }) });
    const head = screen.getByRole("columnheader", { name: /Số lượng/ });
    const cell = screen.getByRole("cell", { name: "5" });
    expect(head.className).toContain("text-right");
    expect(cell.className).toContain("text-right");
    expect(cell.className).toContain("tabular");
    expect(screen.getByRole("columnheader", { name: /Tên/ }).className).not.toContain("text-right");
    expect(screen.getByRole("cell", { name: "A" }).className).not.toContain("text-right");
  });

  it("ô không xuống dòng (hàng 40px, spec 5.2); cột chữ dài opt-in meta.wrap được xuống dòng", () => {
    const cols: ColumnDef<Row, unknown>[] = [...columns, { id: "note", accessorFn: () => "Ghi chú dài", header: "Ghi chú", meta: { label: "Ghi chú", wrap: true } }];
    render(<DataTable<Row> tableId="w" data={[{ id: "a", name: "A", n: 5 }]} columns={cols} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm"/>,
      { wrapper: withNuqsTestingAdapter({ searchParams: "" }) });
    expect(screen.getByRole("cell", { name: "A" }).className).toContain("whitespace-nowrap");
    const note = screen.getByRole("cell", { name: "Ghi chú dài" });
    expect(note.className).toContain("whitespace-normal");
    expect(note.className).not.toContain("whitespace-nowrap");
  });
  it("vùng cuộn: không giới hạn chiều cao dưới md (không cuộn lồng trên cảm ứng), 70vh từ md để header dính", () => {
    render(<DataTable<Row> tableId="h" data={[{ id: "a", name: "A", n: 5 }]} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm"/>,
      { wrapper: withNuqsTestingAdapter({ searchParams: "" }) });
    const region = screen.getByRole("table").closest('[data-slot="scroll-region"]')!;
    const cls = region.className.split(/\s+/);
    expect(cls).toContain("md:max-h-[70vh]");
    expect(cls).not.toContain("max-h-[70vh]");
  });
});
