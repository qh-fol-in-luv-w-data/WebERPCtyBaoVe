// @vitest-environment jsdom
import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, type FieldValues } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { RenderFields, type FieldSpec } from "@/components/patterns/schema-form";

const FIELDS: FieldSpec[] = [{ name: "hireDate", label: "Ngày vào làm", type: "date", required: true }];
let read: () => FieldValues = () => ({});
function Harness({ initial = "" }: { initial?: string }) {
  const form = useForm<FieldValues>({ defaultValues: { hireDate: initial } });
  useEffect(() => { read = form.getValues; }); // gán ngoài render (react-hooks/globals)
  return <form><RenderFields fields={FIELDS} form={form} /><button type="button">Ra ngoài</button></form>;
}

describe("FieldInput type date", () => {
  it("dùng DateInput, không còn input type=date; giá trị form là ISO", async () => {
    const { container } = render(<Harness />);
    expect(container.querySelector('input[type="date"]')).toBeNull();
    const input = screen.getByLabelText(/^Ngày vào làm/);
    expect(input).toHaveAttribute("inputmode", "numeric");
    await userEvent.type(input, "08122026");
    expect(read().hireDate).toBe("2026-12-08");
  });
  it("ngày không tồn tại: lỗi hiện ở chỗ lỗi của Field (id -loi), nối aria", async () => {
    render(<Harness />);
    const input = screen.getByLabelText(/^Ngày vào làm/);
    await userEvent.type(input, "31022026");
    await userEvent.click(screen.getByRole("button", { name: "Ra ngoài" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    expect(screen.getByRole("alert")).toHaveAttribute("id", "hireDate-loi");
    expect(input).toHaveAttribute("aria-describedby", expect.stringContaining("hireDate-loi"));
    expect(read().hireDate).toBe("");
  });
  it("giá trị mặc định ISO hiển thị dd/mm/yyyy", () => {
    render(<Harness initial="2026-12-09" />);
    expect(screen.getByLabelText(/^Ngày vào làm/)).toHaveValue("09/12/2026");
  });
});
