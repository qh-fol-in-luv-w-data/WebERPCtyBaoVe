// @vitest-environment jsdom
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DateInput } from "@/components/ui/date-input";

function Harness({ initial = "", min, max, onChange = () => {} }: { initial?: string; min?: string; max?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <label htmlFor="ngay">Ngày cấp</label>
      <DateInput id="ngay" value={v} min={min} max={max} onChange={(x) => { setV(x); onChange(x); }} />
      <output data-testid="gia-tri">{v}</output>
      <button type="button">Ra ngoài</button>
    </>
  );
}
const input = () => screen.getByLabelText("Ngày cấp");
const value = () => screen.getByTestId("gia-tri").textContent;
const leave = () => userEvent.click(screen.getByRole("button", { name: "Ra ngoài" }));

describe("DateInput", () => {
  it("gõ 05032026 tự chèn dấu / và cho ra 2026-03-05", async () => {
    render(<Harness />);
    await userEvent.type(input(), "05032026");
    expect(input()).toHaveValue("05/03/2026");
    expect(value()).toBe("2026-03-05");
  });
  it("chấp nhận 5/3/2026 và chuẩn hóa khi rời ô", async () => {
    render(<Harness />);
    await userEvent.type(input(), "5/3/2026");
    expect(value()).toBe("2026-03-05");
    await leave();
    expect(input()).toHaveValue("05/03/2026");
  });
  it("31/02/2026 báo Ngày không hợp lệ khi rời ô, không tự sửa", async () => {
    render(<Harness />);
    await userEvent.type(input(), "31/02/2026");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await leave();
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    expect(input()).toHaveValue("31/02/2026");
    expect(input()).toHaveAttribute("aria-invalid", "true");
    expect(input().getAttribute("aria-describedby")).toContain("ngay-ngay-loi");
    expect(value()).toBe("");
  });
  it("giá trị ISO ban đầu hiển thị dd/mm/yyyy", () => {
    render(<Harness initial="2026-12-09" />);
    expect(input()).toHaveValue("09/12/2026");
  });
  it("nhận chuỗi ISO dán vào (fill của e2e vẫn chạy)", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(input());
    await userEvent.paste("2026-11-20");
    expect(onChange).toHaveBeenLastCalledWith("2026-11-20");
  });
  it("nút lịch có tên, mở popover; chọn ngày bằng bàn phím cập nhật giá trị", async () => {
    render(<Harness initial="2026-03-05" />);
    await userEvent.click(screen.getByRole("button", { name: "Chọn ngày" }));
    expect(screen.getByRole("grid", { name: "Tháng 3 năm 2026" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("T2");
    expect(screen.getByRole("button", { name: "Thứ Năm, 5 tháng 3 năm 2026" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(value()).toBe("2026-03-06");
    expect(input()).toHaveValue("06/03/2026");
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });
  it("min/max báo lỗi khi vượt", async () => {
    render(<Harness min="2026-12-11" max="2026-12-31" />);
    await userEvent.type(input(), "10122026");
    await leave();
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn ngày từ 11/12/2026 trở đi");
    await userEvent.clear(input());
    await userEvent.type(input(), "01012027");
    await leave();
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn ngày đến hết 31/12/2026");
  });
});
