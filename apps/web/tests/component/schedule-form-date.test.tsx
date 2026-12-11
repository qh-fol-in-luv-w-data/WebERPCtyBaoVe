// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ScheduleForm } from "@/app/(admin)/muc-tieu/[id]/schedule-form";

const action = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/app/(admin)/muc-tieu/actions", () => ({ addPatrolScheduleAction: action }));

const setup = () => render(<ScheduleForm siteId="s1" points={[{ value: "p1", label: "Cổng chính" }]} checklists={[{ value: "c1", label: "Checklist cổng" }]} tomorrow="2026-12-12" />);
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu lịch tuần tra" }));

/** I2 + minor: ô ngày của lịch tuần tra báo lỗi qua Field (một thông báo), chặn gửi khi còn ngày sai */
describe("ScheduleForm ô ngày", () => {
  it("Hiệu lực đến gõ sai: không gửi, focus ô đó, chỉ một thông báo ở Field", async () => {
    setup();
    const to = screen.getByLabelText(/^Hiệu lực đến/);
    await userEvent.type(to, "31022027");
    await save();
    expect(action).not.toHaveBeenCalled();
    expect(to).toHaveFocus();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveAttribute("id", "effectiveTo-loi");
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    expect(to).toHaveAttribute("aria-describedby", expect.stringContaining("effectiveTo-loi"));
  });
  it("Hiệu lực từ (bắt buộc) gõ sai: vẫn ghi Ngày không hợp lệ, không phải lỗi zod", async () => {
    setup();
    const from = screen.getByLabelText(/^Hiệu lực từ/);
    await userEvent.clear(from);
    await userEvent.type(from, "31022027");
    await save();
    expect(action).not.toHaveBeenCalled();
    expect(from).toHaveFocus();
    expect(screen.getByText("Ngày không hợp lệ")).toHaveAttribute("id", "effectiveFrom-loi");
    expect(screen.queryByText("Chọn ngày bắt đầu hiệu lực")).not.toBeInTheDocument();
  });
});
