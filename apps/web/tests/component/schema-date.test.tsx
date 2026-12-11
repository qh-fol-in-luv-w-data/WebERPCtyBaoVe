// @vitest-environment jsdom
import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, type FieldValues } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { RenderFields, SchemaForm, type FieldSpec } from "@/components/patterns/schema-form";
import { QUALIFICATION_FIELDS } from "@/app/(admin)/nhan-su/field-specs";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FIELDS: FieldSpec[] = [{ name: "hireDate", label: "Ngày vào làm", type: "date", required: true }];
let read: () => FieldValues = () => ({});
function Harness({ initial = "" }: { initial?: string }) {
  const form = useForm<FieldValues>({ defaultValues: { hireDate: initial } });
  useEffect(() => { read = form.getValues; }); // gán ngoài render (react-hooks/globals)
  return <form><RenderFields fields={FIELDS} form={form} /><button type="button">Ra ngoài</button><button type="button" onClick={() => form.reset({ hireDate: "2026-12-09" })}>Đặt lại</button></form>;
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
  it("I1: reset form thì lỗi ở Field biến mất và ô hiện lại giá trị mới", async () => {
    render(<Harness />);
    const input = screen.getByLabelText(/^Ngày vào làm/);
    await userEvent.type(input, "31022026");
    await userEvent.click(screen.getByRole("button", { name: "Ra ngoài" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    await userEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).toHaveValue("09/12/2026");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(read().hireDate).toBe("2026-12-09");
  });
});

/** I2: còn ô ngày đang báo lỗi thì SchemaForm không gửi, focus ô ngày lỗi đầu tiên */
describe("SchemaForm chặn gửi khi ô ngày sai", () => {
  const defaults = { qualType: "degree", name: "Cử nhân Luật", docNo: "", issuer: "Đại học Luật Hà Nội", issueDate: "2020-06-01", expiryDate: "" };
  const setup = () => {
    const action = vi.fn().mockResolvedValue({ ok: true, data: null });
    render(<SchemaForm schemaKey="qualification" fields={QUALIFICATION_FIELDS} defaults={defaults} action={action} submitLabel="Lưu" successMessage="Đã lưu" />);
    return action;
  };
  const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));

  it("ô không bắt buộc gõ sai: không gửi (không lưu thành chuỗi rỗng), focus ô đó, một thông báo", async () => {
    const action = setup();
    const expiry = screen.getByLabelText(/^Ngày hết hạn/);
    await userEvent.type(expiry, "31022027");
    await save();
    expect(action).not.toHaveBeenCalled();
    expect(expiry).toHaveFocus();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveAttribute("id", "expiryDate-loi");
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
  });
  it("ô bắt buộc gõ sai: vẫn ghi Ngày không hợp lệ, không thay bằng lỗi zod", async () => {
    const action = setup();
    const issue = screen.getByLabelText(/^Ngày cấp/);
    await userEvent.clear(issue);
    await userEvent.type(issue, "31022026");
    await save();
    expect(action).not.toHaveBeenCalled();
    expect(issue).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveAttribute("id", "issueDate-loi");
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
  });
  it("Enter trong ô ngày sai: không gửi", async () => {
    const action = setup();
    await userEvent.type(screen.getByLabelText(/^Ngày hết hạn/), "31022027{Enter}");
    expect(action).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
  });
  it("sửa lại ngày đúng thì gửi được, giá trị là ISO", async () => {
    const action = setup();
    const expiry = screen.getByLabelText(/^Ngày hết hạn/);
    await userEvent.type(expiry, "31022027");
    await save();
    expect(action).not.toHaveBeenCalled();
    await userEvent.clear(expiry);
    await userEvent.type(expiry, "28022027");
    await save();
    await vi.waitFor(() => expect(action).toHaveBeenCalledWith({ ...defaults, expiryDate: "2027-02-28" }));
  });
});
