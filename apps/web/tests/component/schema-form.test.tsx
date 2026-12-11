// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SchemaForm } from "@/components/patterns/schema-form";
import { CONTACT_FIELDS } from "@/app/(admin)/nhan-su/field-specs";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const defaults = { phone: "0912345678", email: "", permanentAddress: "Nam Định", currentAddress: "Hà Nội" };

describe("SchemaForm", () => {
  it("chặn gửi khi sai, hiện lỗi tại trường và nối aria", async () => {
    const action = vi.fn();
    render(<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={defaults} action={action} submitLabel="Lưu liên hệ" successMessage="Đã lưu" />);
    const phone = screen.getByLabelText(/Số điện thoại/);
    await userEvent.clear(phone);
    await userEvent.type(phone, "123");
    await userEvent.click(screen.getByRole("button", { name: "Lưu liên hệ" }));
    expect(action).not.toHaveBeenCalled();
    expect(await screen.findByText("Số điện thoại gồm 10 chữ số, bắt đầu bằng 0")).toBeInTheDocument();
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveAttribute("aria-describedby", expect.stringContaining("phone-loi"));
  });
  it("gửi giá trị thô lên action khi hợp lệ và hiện lỗi server trả về", async () => {
    const action = vi.fn().mockResolvedValue({ ok: false, error: "x", fieldErrors: { currentAddress: "Địa chỉ bị từ chối" } });
    render(<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={defaults} action={action} submitLabel="Lưu liên hệ" successMessage="Đã lưu" />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu liên hệ" }));
    expect(action).toHaveBeenCalledWith(defaults);
    expect(await screen.findByText("Địa chỉ bị từ chối")).toBeInTheDocument();
  });
  // Review cuối S9 (M9): lỗi server → focus vào trường lỗi đầu tiên (theo thứ tự trên form)
  it("lỗi server ở nhiều trường: focus trường lỗi đầu tiên trên form", async () => {
    const action = vi.fn().mockResolvedValue({ ok: false, error: "x", fieldErrors: { currentAddress: "Địa chỉ bị từ chối", phone: "Số điện thoại đã dùng" } });
    render(<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={defaults} action={action} submitLabel="Lưu liên hệ" successMessage="Đã lưu" />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu liên hệ" }));
    expect(await screen.findByText("Số điện thoại đã dùng")).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByLabelText(/Số điện thoại/)).toHaveFocus());
  });
});
