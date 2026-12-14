// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CommandMenu } from "@/components/shell/command-menu";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("CommandMenu", () => {
  it("gõ không dấu vẫn tìm ra nhân viên có dấu", async () => {
    render(<CommandMenu nav={[]} actions={[]} entities={[
      { id: "e1", label: "Nguyễn Văn Đức", hint: "NV001", href: "/nhan-su/e1", group: "Nhân viên" },
      { id: "e2", label: "Trần Thị Mai", hint: "NV002", href: "/nhan-su/e2", group: "Nhân viên" },
    ]} />);
    await userEvent.click(screen.getByRole("button", { name: /Tìm hoặc chuyển trang/ }));
    await userEvent.type(screen.getByPlaceholderText("Tìm nhân viên, mục tiêu, khách hàng, hợp đồng hoặc lệnh"), "nguyen duc");
    expect(screen.getByRole("option", { name: /Nguyễn Văn Đức/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Trần Thị Mai/ })).not.toBeInTheDocument();
  });
});
