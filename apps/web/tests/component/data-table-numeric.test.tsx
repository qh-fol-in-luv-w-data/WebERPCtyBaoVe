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
});
