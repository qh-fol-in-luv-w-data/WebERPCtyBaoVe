// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ActionBoard } from "@/components/incidents/action-board";
import type { ActionItemRow } from "@/lib/data/action-items";

vi.mock("@/app/actions/action-items", () => ({ setActionItemStatusAction: vi.fn(), reassignActionItemAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const row = (n: number, over: Partial<ActionItemRow>): ActionItemRow => ({
  id: `ai-${n}`, code: `VX-000${n}`, title: `Việc ${n}`, description: "", sourceType: "manual", sourceLabel: "Giao trực tiếp", sourceHref: null, siteId: "s-01", siteName: "An Phú Tower",
  assigneeUserId: "u", assigneeName: "Chỉ huy A", dueDate: "2026-12-15", status: "open", overdue: false, createdAt: "2026-12-01T08:00:00+07:00", closedAt: null, resolution: null, returnNote: null, carriedWeeks: 0, canUpdate: true, canManage: true, next: ["in_progress", "done", "cancelled"], assignees: [], ...over,
});

it("4 cột theo trạng thái; cột Xong chỉ lấy 7 ngày gần nhất; việc hủy không lên board (Q6)", () => {
  render(<ActionBoard now="2026-12-10T21:30:00+07:00" items={[
    row(1, {}), row(2, { status: "in_progress", overdue: true }), row(3, { status: "done", closedAt: "2026-12-08T08:00:00+07:00" }),
    row(4, { status: "done", closedAt: "2026-12-01T08:00:00+07:00" }), row(5, { status: "cancelled", closedAt: "2026-12-09T08:00:00+07:00" }),
    row(6, { sourceType: "survey", status: "pending_confirm", resolution: "Đã bổ sung người", next: ["done", "in_progress"] }), row(7, { status: "in_progress", returnNote: "Chưa có biên bản" }),
  ]} />);
  const col = (name: string) => screen.getByRole("region", { name });
  expect(within(col("Mở (1)")).getByText("Việc 1")).toBeVisible();
  expect(within(col("Đang xử lý (2)")).getByTestId("the-VX-0002")).toHaveTextContent("Quá hạn");
  expect(within(col("Đang xử lý (2)")).getByTestId("the-VX-0007")).toHaveTextContent("Quản lý trả lại: Chưa có biên bản");
  expect(within(col("Chờ xác nhận (1)")).getByTestId("the-VX-0006")).toHaveTextContent("Đã bổ sung người");
  expect(within(col("Chờ xác nhận (1)")).getByRole("button", { name: "Xác nhận VX-0006" })).toBeVisible();
  expect(within(col("Xong (1)")).getByText("Việc 3")).toBeVisible();
  expect(screen.queryByText("Việc 4")).toBeNull();
  expect(screen.queryByText("Việc 5")).toBeNull();
  expect(within(col("Mở (1)")).getByRole("button", { name: "Bắt đầu VX-0001" })).toBeVisible();
});
it("cột trống có câu trống", () => {
  render(<ActionBoard now="2026-12-10T21:30:00+07:00" items={[]} />);
  expect(screen.getAllByText("Không có việc.")).toHaveLength(4);
});
