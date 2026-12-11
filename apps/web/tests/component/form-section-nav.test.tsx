// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { FormSectionNav, remainingSummary, sectionStatuses, type FormSectionDef } from "@/components/patterns/form-section-nav";

const schema = z.object({ name: z.string().min(1, "Nhập họ tên"), phone: z.string().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số"), note: z.string() });
const SECTIONS: FormSectionDef[] = [
  { id: "a", title: "Nhận dạng", fields: ["name"], required: ["name"] },
  { id: "b", title: "Liên hệ", fields: ["phone", "note"], required: ["phone"] },
];

function Harness() {
  const form = useForm<FieldValues>({ defaultValues: { name: "", phone: "", note: "" }, resolver: zodResolver(schema as never) as unknown as Resolver<FieldValues> });
  return (
    <form noValidate onSubmit={form.handleSubmit(() => {})}>
      <FormSectionNav control={form.control} sections={SECTIONS} />
      <section id="a"><h2 id="a-tieu-de" tabIndex={-1}>Nhận dạng</h2><label htmlFor="name">Họ tên</label><input id="name" {...form.register("name")} /></section>
      <section id="b"><h2 id="b-tieu-de" tabIndex={-1}>Liên hệ</h2><label htmlFor="phone">Điện thoại</label><input id="phone" {...form.register("phone")} /></section>
      <button type="submit">Lưu</button>
    </form>
  );
}
const nav = () => screen.getByRole("navigation", { name: "Các nhóm thông tin" });

describe("FormSectionNav", () => {
  it("nhóm đủ trường bắt buộc chuyển xong", async () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Nhận dạng" })).toHaveAttribute("data-state", "idle");
    await userEvent.type(screen.getByLabelText("Họ tên"), "Lương Văn Kiên");
    expect(screen.getByRole("button", { name: "Nhận dạng, đã xong" })).toHaveAttribute("data-state", "done");
  });
  it("sau khi lưu còn lỗi: nhóm lỗi hiện số lỗi và nhận focus", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Họ tên"), "Lương Văn Kiên");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const b = await screen.findByRole("button", { name: "Liên hệ, 1 lỗi" });
    expect(b).toHaveFocus();
    expect(b).toHaveTextContent("Liên hệ · 1 lỗi");
    expect(nav()).toContainElement(b);
  });
  it("bấm nút nhóm thì focus vào tiêu đề nhóm", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Liên hệ" }));
    expect(screen.getByRole("heading", { name: "Liên hệ" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Liên hệ" })).toHaveAttribute("aria-current", "true");
  });
  it("đếm lỗi lồng nhau theo tiền tố (nhóm lặp)", () => {
    const s = sectionStatuses(
      [{ id: "gia-dinh", title: "Quan hệ gia đình", fields: ["family"], required: ["family.0.relation", "family.0.fullName"] }],
      { family: [{ relation: "Bố", fullName: "" }] },
      { family: [{ fullName: { message: "Nhập họ tên", type: "too_small" } }] },
    );
    expect(s["gia-dinh"]).toEqual({ state: "error", errorCount: 1, missing: 1 });
  });
  it("nhóm không có trường bắt buộc không tự hiện xong", () => {
    const s = sectionStatuses([{ id: "trinh-do", title: "Trình độ", fields: ["educationLevel"], required: [] }], { educationLevel: "" }, {});
    expect(s["trinh-do"]!.state).toBe("idle");
  });
  it("dòng trạng thái thanh lưu đếm trường bắt buộc còn thiếu và lỗi", () => {
    const s = sectionStatuses(SECTIONS, { name: "", phone: "" }, { phone: { message: "Số điện thoại gồm 10 chữ số", type: "invalid_string" } });
    expect(remainingSummary(s)).toBe("Còn 2 trường bắt buộc · 1 lỗi");
  });
  it("lưu qua kiểm tra rồi server lỗi không kèm lỗi trường: gõ giá trị sai sau đó không giành focus của ô", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Họ tên"), "Lương Văn Kiên");
    await userEvent.type(screen.getByLabelText("Điện thoại"), "0987654321");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const name = screen.getByLabelText("Họ tên");
    await userEvent.clear(name);
    expect(await screen.findByRole("button", { name: "Nhận dạng, 1 lỗi" })).toBeInTheDocument();
    expect(name).toHaveFocus();
  });
  it("lỗi trường do server trả về: nút nhóm lỗi nhận focus qua focusSignal", async () => {
    function ServerHarness() {
      const form = useForm<FieldValues>({ defaultValues: { name: "Lương Văn Kiên", phone: "0987654321", note: "" }, resolver: zodResolver(schema as never) as unknown as Resolver<FieldValues>, shouldFocusError: false });
      const [signal, setSignal] = useState(0);
      // như form thật: action chạy trong transition không được handleSubmit đợi, lỗi server đến sau khi submitCount đã tăng
      const onSubmit = form.handleSubmit(() => {
        setTimeout(() => { form.setError("phone", { message: "Số điện thoại đã tồn tại" }); setSignal((n) => n + 1); }, 20);
      });
      return (
        <form noValidate onSubmit={onSubmit}>
          <FormSectionNav control={form.control} sections={SECTIONS} focusSignal={signal} />
          <section id="a"><h2 id="a-tieu-de" tabIndex={-1}>Nhận dạng</h2></section>
          <section id="b"><h2 id="b-tieu-de" tabIndex={-1}>Liên hệ</h2><label htmlFor="phone">Điện thoại</label><input id="phone" {...form.register("phone")} /></section>
          <button type="submit">Lưu</button>
        </form>
      );
    }
    render(<ServerHarness />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("button", { name: "Liên hệ, 1 lỗi" })).toHaveFocus();
  });
});
