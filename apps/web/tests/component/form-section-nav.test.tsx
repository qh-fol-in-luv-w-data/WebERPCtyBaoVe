// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormSectionNav, remainingSummary, sectionStatuses, type FormSectionDef } from "@/components/patterns/form-section-nav";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";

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

/** IntersectionObserver giả: giữ callback để test tự gửi từng đợt entry (trình duyệt chỉ gửi các entry vừa đổi) */
class FakeIO {
  static instances: FakeIO[] = [];
  observed: Element[] = [];
  constructor(public cb: IntersectionObserverCallback) { FakeIO.instances.push(this); }
  observe(el: Element) { this.observed.push(el); }
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
  emit(changes: [id: string, visible: boolean, top: number][]) {
    const entries = changes.map(([id, visible, top]) => ({ target: document.getElementById(id)!, isIntersecting: visible, boundingClientRect: { top } } as unknown as IntersectionObserverEntry));
    act(() => this.cb(entries, this as unknown as IntersectionObserver));
  }
}

describe("FormSectionNav – Đang xem theo vị trí cuộn", () => {
  afterEach(() => { vi.unstubAllGlobals(); FakeIO.instances = []; });
  const THREE: FormSectionDef[] = [...SECTIONS, { id: "c", title: "Ghi chú", fields: ["note"], required: [] }];
  function ScrollHarness() {
    const form = useForm<FieldValues>({ defaultValues: { name: "", phone: "", note: "" } });
    useWatch({ control: form.control }); // như form thật (useSectionStatuses ở form cha): mỗi phím gõ render lại form cha
    return (
      <form noValidate>
        {/* mảng mới mỗi lần render: observer không được dựng lại khi id các nhóm không đổi */}
        <FormSectionNav control={form.control} sections={[...THREE]} />
        <section id="a"><h2 id="a-tieu-de" tabIndex={-1}>Nhận dạng</h2><label htmlFor="name">Họ tên</label><input id="name" {...form.register("name")} /></section>
        <section id="b"><h2 id="b-tieu-de" tabIndex={-1}>Liên hệ</h2></section>
        <section id="c"><h2 id="c-tieu-de" tabIndex={-1}>Ghi chú</h2></section>
      </form>
    );
  }
  const current = () => screen.getAllByRole("button").find((b) => b.getAttribute("aria-current") === "true")?.textContent;

  it("nhóm Đang xem là nhóm trên cùng trong số mọi nhóm đang hiện, không chỉ các entry vừa đổi", () => {
    vi.stubGlobal("IntersectionObserver", FakeIO);
    render(<ScrollHarness />);
    const io = FakeIO.instances.at(-1)!;
    io.emit([["a", true, 130], ["b", true, 400]]);
    expect(current()).toBe("Nhận dạng");
    // Chỉ c vừa hiện: a vẫn hiện và nằm trên cùng
    io.emit([["c", true, 700]]);
    expect(current()).toBe("Nhận dạng");
    // Chỉ a vừa khuất: b (vẫn hiện, không có trong đợt này) thành Đang xem
    io.emit([["a", false, -50]]);
    expect(current()).toBe("Liên hệ");
  });
  it("gõ vào ô không dựng lại observer", async () => {
    vi.stubGlobal("IntersectionObserver", FakeIO);
    render(<ScrollHarness />);
    const before = FakeIO.instances.length;
    await userEvent.type(screen.getByLabelText("Họ tên"), "Kiên");
    expect(FakeIO.instances.length).toBe(before);
  });
});

describe("StickySaveBar – dòng trạng thái", () => {
  it("mỗi số đếm liền với chữ của nó (không tách '0' và 'lỗi' khi xuống dòng ở 390px); chữ đọc được giữ nguyên", () => {
    render(<StickySaveBar visible saving={false} onCancel={() => {}} submitLabel="Tạo hồ sơ" status="Còn 12 trường bắt buộc · 0 lỗi" />);
    const p = screen.getByText((_, el) => el?.tagName === "P" && el.textContent === "Còn 12 trường bắt buộc · 0 lỗi");
    const nowrap = Array.from(p.querySelectorAll(".whitespace-nowrap")).map((s) => s.textContent);
    expect(nowrap).toEqual(["12 trường", "0 lỗi"]);
  });
});
