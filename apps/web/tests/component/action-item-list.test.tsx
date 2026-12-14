// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActionItemList } from "@/components/patterns/action-item-list";
import type { ActionItemRow } from "@/lib/data/action-items";

const setStatus = vi.fn<(id: string, values: unknown) => Promise<{ ok: true; data: undefined }>>(async () => ({ ok: true, data: undefined }));
const reassign = vi.fn<(id: string, values: unknown) => Promise<{ ok: true; data: undefined }>>(async () => ({ ok: true, data: undefined }));
vi.mock("@/app/actions/action-items", () => ({ setActionItemStatusAction: (id: string, v: unknown) => setStatus(id, v), reassignActionItemAction: (id: string, v: unknown) => reassign(id, v), createManualActionItemAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const row = (over: Partial<ActionItemRow> = {}): ActionItemRow => ({
  id: "ai-1", code: "VX-0001", title: "Thay bóng đèn", description: "", sourceType: "incident", sourceLabel: "Sự cố", sourceHref: "/su-co/inc-1", siteId: "s-01", siteName: "An Phú Tower",
  assigneeUserId: "u", assigneeName: "Chỉ huy A", dueDate: "2026-12-09", status: "open", overdue: true, createdAt: "2026-12-01T08:00:00+07:00", closedAt: null, resolution: null, returnNote: null, carriedWeeks: 2, canUpdate: true, canManage: false, next: ["in_progress", "done"], assignees: [], ...over,
});

describe("ActionItemList", () => {
  beforeEach(() => setStatus.mockClear());
  it("hiện trạng thái, quá hạn, số tuần tồn và nguồn", () => {
    render(<ActionItemList items={[row()]} empty="Chưa có việc." showSource />);
    const r = screen.getByTestId("viec-VX-0001");
    expect(r).toHaveTextContent("Quá hạn");
    expect(r).toHaveTextContent("Tồn 2 tuần");
    expect(within(r).getByRole("link", { name: "Sự cố" })).toHaveAttribute("href", "/su-co/inc-1");
  });
  it("bấm Bắt đầu gửi trạng thái; Hoàn thành bắt ghi kết quả", async () => {
    render(<ActionItemList items={[row()]} empty="" />);
    await userEvent.click(screen.getByRole("button", { name: "Bắt đầu VX-0001" }));
    expect(setStatus).toHaveBeenCalledWith("ai-1", { status: "in_progress", resolution: "" });
    setStatus.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Hoàn thành VX-0001" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hoàn thành" }));
    expect(await screen.findByText("Ghi kết quả xử lý (ít nhất 5 ký tự)")).toBeVisible();
    expect(setStatus).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Kết quả xử lý/), "Đã thay 3 bóng");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hoàn thành" }));
    expect(setStatus).toHaveBeenCalledWith("ai-1", { status: "done", resolution: "Đã thay 3 bóng" });
  });
  it("người chỉ xem không có nút; người được giao không có Hủy việc; quản lý có", () => {
    const { rerender } = render(<ActionItemList items={[row({ canUpdate: false, next: [] })]} empty="" />);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<ActionItemList items={[row()]} empty="" />);
    expect(screen.queryByRole("button", { name: /Hủy việc/ })).toBeNull();
    rerender(<ActionItemList items={[row({ canManage: true, next: ["in_progress", "done", "cancelled"] })]} empty="" />);
    expect(screen.getByRole("button", { name: "Hủy việc VX-0001" })).toBeVisible();
    rerender(<ActionItemList items={[row({ canManage: true, status: "done", next: ["open"], overdue: false, resolution: "Xong rồi" })]} empty="" />);
    expect(screen.getByRole("button", { name: "Mở lại VX-0001" })).toBeVisible();
    expect(screen.getByText("Xong rồi")).toBeVisible();
  });
  it("việc khảo sát: người xử lý Báo xong; đang chờ thì quản lý Xác nhận hoặc Trả lại kèm lý do (Q4)", async () => {
    const { rerender } = render(<ActionItemList items={[row({ sourceType: "survey", status: "in_progress", next: ["pending_confirm"] })]} empty="" />);
    await userEvent.click(screen.getByRole("button", { name: "Báo xong VX-0001" }));
    await userEvent.type(screen.getByLabelText(/Kết quả xử lý/), "Đã bổ sung người ca đêm");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Báo xong" }));
    expect(setStatus).toHaveBeenLastCalledWith("ai-1", { status: "pending_confirm", resolution: "Đã bổ sung người ca đêm" });
    rerender(<ActionItemList items={[row({ sourceType: "survey", status: "pending_confirm", resolution: "Đã bổ sung người ca đêm", next: [] })]} empty="" />);
    expect(screen.getByText("Chờ xác nhận")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<ActionItemList items={[row({ sourceType: "survey", status: "pending_confirm", next: ["done", "in_progress", "cancelled"] })]} empty="" />);
    await userEvent.click(screen.getByRole("button", { name: "Trả lại VX-0001" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Trả lại" }));
    expect(await screen.findByText("Ghi lý do trả lại (ít nhất 5 ký tự)")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận VX-0001" }));
    expect(setStatus).toHaveBeenLastCalledWith("ai-1", { status: "done", resolution: "" });
  });
  it("quản lý giao lại việc cho người khác", async () => {
    render(<ActionItemList items={[row({ canManage: true, assignees: [{ value: "u", label: "Chỉ huy A" }, { value: "u2", label: "Quản lý B" }] })]} empty="" />);
    await userEvent.click(screen.getByRole("button", { name: "Giao lại VX-0001" }));
    await userEvent.selectOptions(screen.getByLabelText(/Người xử lý/), "u2");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Giao lại" }));
    expect(reassign).toHaveBeenLastCalledWith("ai-1", expect.objectContaining({ assigneeUserId: "u2" }));
  });
  it("danh sách rỗng hiện câu trống", () => {
    render(<ActionItemList items={[]} empty="Chưa giao việc nào." />);
    expect(screen.getByText("Chưa giao việc nào.")).toBeVisible();
  });
});
