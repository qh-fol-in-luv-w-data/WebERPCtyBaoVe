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

  // Vòng sửa 1 (review Task 1)
  it("I1: giá trị đổi từ ngoài xóa lỗi và báo onErrorChange(null); có onErrorChange thì không tự hiện lỗi", async () => {
    const onErrorChange = vi.fn();
    function Outside() {
      const [v, setV] = useState("");
      return (
        <>
          <label htmlFor="ngay">Ngày cấp</label>
          <DateInput id="ngay" value={v} onChange={setV} onErrorChange={onErrorChange} />
          <button type="button" onClick={() => setV("2026-12-09")}>Đặt ngày</button>
        </>
      );
    }
    render(<Outside />);
    await userEvent.type(input(), "31022026");
    await userEvent.click(screen.getByRole("button", { name: "Đặt ngày" }));
    expect(onErrorChange).toHaveBeenCalledWith("Ngày không hợp lệ");
    expect(onErrorChange).toHaveBeenLastCalledWith(null);
    expect(input()).toHaveValue("09/12/2026");
    expect(input()).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("lỗi tự hiện có icon ẩn với trình đọc màn hình", async () => {
    render(<Harness />);
    await userEvent.type(input(), "31/02/2026");
    await leave();
    expect(screen.getByRole("alert").querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });
  it("Enter khi ngày sai: báo lỗi và không gửi form; ngày đúng thì gửi", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    function InForm() {
      const [v, setV] = useState("");
      return <form onSubmit={onSubmit}><label htmlFor="ngay">Ngày cấp</label><DateInput id="ngay" value={v} onChange={setV} /><button type="submit">Gửi</button></form>;
    }
    render(<InForm />);
    await userEvent.type(input(), "31022026{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    await userEvent.clear(input());
    await userEvent.type(input(), "28022026{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  it("name nằm ở ô ẩn mang giá trị ISO, ô hiển thị không có name", () => {
    const { container } = render(<DateInput id="ngay" name="ngayCap" value="2026-03-05" onChange={() => {}} />);
    expect(container.querySelector('input[type="hidden"][name="ngayCap"]')).toHaveValue("2026-03-05");
    expect(container.querySelector("#ngay")).not.toHaveAttribute("name");
  });
  it("bấm Tháng sau/Tháng trước: focus ở lại nút vừa bấm", async () => {
    render(<Harness initial="2026-03-05" />);
    await userEvent.click(screen.getByRole("button", { name: "Chọn ngày" }));
    await userEvent.click(screen.getByRole("button", { name: "Tháng sau" }));
    expect(screen.getByRole("grid", { name: "Tháng 4 năm 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tháng sau" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Tháng trước" }));
    expect(screen.getByRole("grid", { name: "Tháng 3 năm 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tháng trước" })).toHaveFocus();
  });
  it("ngày bị khóa không nhận focus: kéo về ngày chọn được gần nhất", async () => {
    render(<Harness initial="2026-12-05" min="2026-12-11" max="2026-12-31" />);
    await userEvent.click(screen.getByRole("button", { name: "Chọn ngày" }));
    const first = screen.getByRole("button", { name: "Thứ Sáu, 11 tháng 12 năm 2026" });
    expect(first).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(first).toHaveFocus();
    await userEvent.keyboard("{PageDown}");
    expect(screen.getByRole("button", { name: "Thứ Năm, 31 tháng 12 năm 2026" })).toHaveFocus();
  });
});
