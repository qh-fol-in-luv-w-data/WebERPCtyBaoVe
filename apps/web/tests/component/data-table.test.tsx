// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable, normalizeVi } from "@/components/patterns/data-table";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), usePathname: () => "/x", useSearchParams: () => new URLSearchParams() }));

interface Row { id: string; name: string; branch: string; status: string }
const rows: Row[] = Array.from({ length: 25 }, (_, i) => ({
  id: `r${i + 1}`, name: i === 0 ? "Nguyễn Văn Đức" : `Người ${i + 1}`, branch: i % 2 ? "HN" : "HCM", status: i < 3 ? "terminated" : "active",
}));
const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: "name", header: "Họ tên", meta: { label: "Họ tên" } },
  { accessorKey: "branch", header: "Chi nhánh", meta: { label: "Chi nhánh" } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" } },
];
const facets = [
  { columnId: "branch", title: "Chi nhánh", options: [{ value: "HN", label: "Hà Nội" }, { value: "HCM", label: "Hồ Chí Minh" }] },
  { columnId: "status", title: "Trạng thái", options: [{ value: "active", label: "Đang làm" }, { value: "terminated", label: "Đã nghỉ" }] },
];

function setup(search = "", extra: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  return render(
    <DataTable<Row> tableId="t" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm theo tên" facets={facets} {...extra} />,
    { wrapper: withNuqsTestingAdapter({ searchParams: search }) },
  );
}
const bodyRows = () => screen.getAllByRole("row").slice(1);

describe("normalizeVi", () => {
  it("bỏ dấu và đ", () => expect(normalizeVi("Nguyễn Văn Đức")).toBe("nguyen van duc"));
});

describe("DataTable", () => {
  beforeEach(() => localStorage.clear());

  it("phân trang 20 dòng và hiện tổng số", () => {
    setup();
    expect(bodyRows()).toHaveLength(20);
    expect(screen.getByText("25 kết quả")).toBeInTheDocument();
  });
  it("tìm không dấu vẫn ra", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText("Tìm theo tên"), "nguyen van duc");
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText("Nguyễn Văn Đức")).toBeInTheDocument();
  });
  it("lọc phân loại có đếm số", async () => {
    setup();
    await userEvent.click(within(screen.getByRole("group", { name: "Bộ lọc" })).getByRole("button", { name: /Trạng thái/ }));
    const opt = await screen.findByRole("option", { name: /Đã nghỉ/ });
    expect(opt).toHaveTextContent("3");
    await userEvent.click(opt);
    expect(screen.getByText("3 kết quả")).toBeInTheDocument();
  });
  it("đọc bộ lọc từ URL", () => {
    setup("?f.branch=HN&q=Người");
    expect(screen.getByText("12 kết quả")).toBeInTheDocument();
  });
  it("ẩn cột và nhớ lựa chọn", async () => {
    const { unmount } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Cột hiển thị" }));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Chi nhánh" }));
    expect(screen.queryByRole("columnheader", { name: "Chi nhánh" })).not.toBeInTheDocument();
    unmount();
    setup();
    expect(screen.queryByRole("columnheader", { name: "Chi nhánh" })).not.toBeInTheDocument();
  });
  it("chọn dòng hiện thanh thao tác hàng loạt", async () => {
    setup("", { bulkActions: (sel) => <button type="button">Xuất {sel.length} người</button> });
    await userEvent.click(within(bodyRows()[0]!).getByRole("checkbox"));
    await userEvent.click(within(bodyRows()[1]!).getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "Xuất 2 người" })).toBeInTheDocument();
    expect(screen.getByText("Đã chọn 2")).toBeInTheDocument();
  });
  it("lưu chế độ xem", async () => {
    setup("?f.status=terminated");
    await userEvent.click(screen.getByRole("button", { name: "Chế độ xem" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Lưu chế độ xem hiện tại" }));
    await userEvent.type(screen.getByLabelText("Tên chế độ xem"), "Đã nghỉ việc");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(JSON.parse(localStorage.getItem("dt:t:views")!)).toEqual([{ name: "Đã nghỉ việc", query: "f.status=terminated" }]);
  });
  it("rỗng hiện trạng thái rỗng", () => {
    render(<DataTable<Row> tableId="t2" data={[]} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm" emptyState={<p>Chưa có hồ sơ nào</p>} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.getByText("Chưa có hồ sơ nào")).toBeInTheDocument();
  });
  it("lọc không ra kết quả hiện gợi ý xóa bộ lọc", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText("Tìm theo tên"), "zzz");
    expect(screen.getByText("Không có kết quả phù hợp với bộ lọc")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xóa bộ lọc" })).toBeInTheDocument();
  });
  it("đổi bộ lọc thì bỏ chọn, thao tác hàng loạt không chạm dòng bị ẩn", async () => {
    const seen: string[][] = [];
    setup("", { bulkActions: (sel) => { seen.push(sel.map((r) => r.id)); return <span>{sel.length} dòng</span>; } });
    await userEvent.click(within(bodyRows()[0]!).getByRole("checkbox"));
    await userEvent.click(within(bodyRows()[1]!).getByRole("checkbox"));
    expect(screen.getByText("Đã chọn 2")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("group", { name: "Bộ lọc" })).getByRole("button", { name: /Trạng thái/ }));
    await userEvent.click(await screen.findByRole("option", { name: /Đã nghỉ/ }));
    expect(screen.queryByText(/^Đã chọn/)).not.toBeInTheDocument();
    expect(seen.every((ids) => ids.every((id) => ["r1", "r2", "r3"].includes(id)))).toBe(true);
  });
  it("tùy chọn cột nhớ sau khi mount lại và mặc định không đè lên dữ liệu đã lưu", async () => {
    localStorage.setItem("dt:t:prefs", JSON.stringify({ hidden: { branch: false }, density: "comfortable" }));
    setup();
    expect(await screen.findByText("25 kết quả")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Chi nhánh" })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("dt:t:prefs")!)).toEqual({ hidden: { branch: false }, density: "comfortable" });
  });
  // Review cuối S4 (1a T10): Enter trên checkbox/nút trong dòng không mở xem nhanh; Enter trên chính dòng thì mở
  it("Enter trên checkbox trong dòng không mở xem nhanh, Enter trên dòng thì mở", async () => {
    const onUrlUpdate = vi.fn();
    render(
      <DataTable<Row> tableId="t" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm theo tên"
        bulkActions={() => <button type="button">Xuất</button>} renderPreview={(r) => <p>Xem nhanh {r.name}</p>} />,
      { wrapper: withNuqsTestingAdapter({ searchParams: "", onUrlUpdate, hasMemory: true }) },
    );
    // Phím Enter nổi bọt từ checkbox lên dòng (Radix Checkbox không tự xử lý Enter)
    fireEvent.keyDown(within(bodyRows()[0]!).getByRole("checkbox"), { key: "Enter" });
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByText(/Xem nhanh/)).not.toBeInTheDocument();
    expect(onUrlUpdate.mock.calls.some(([u]) => String(u.queryString).includes("xem="))).toBe(false);
    fireEvent.keyDown(bodyRows()[1]!, { key: "Enter" });
    expect(await screen.findByText(/Xem nhanh Người 2/)).toBeInTheDocument();
  });
});
