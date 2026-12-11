// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { useForm, type FieldValues } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { Field, FormSection } from "@/components/patterns/field";
import { fieldSpan, RenderFields, SPAN_CLASS, type FieldSpec } from "@/components/patterns/schema-form";
import { CONTACT_FIELDS, IDENTITY_FIELDS } from "@/app/(admin)/nhan-su/field-specs";

describe("fieldSpan", () => {
  it("mặc định 3 cột, textarea 6 cột, span ghi đè", () => {
    expect(fieldSpan({ name: "a", label: "A", type: "text" })).toBe(3);
    expect(fieldSpan({ name: "b", label: "B", type: "textarea" })).toBe(6);
    expect(fieldSpan({ name: "c", label: "C", type: "text", span: 2 })).toBe(2);
  });
  it("field-specs: địa chỉ chiếm 6 cột, chiều cao 2 cột", () => {
    expect(fieldSpan(CONTACT_FIELDS.find((f) => f.name === "permanentAddress")!)).toBe(6);
    expect(fieldSpan(IDENTITY_FIELDS.find((f) => f.name === "fullName")!)).toBe(3);
  });
  it("lớp cột: dưới 640px luôn 6 cột", () => {
    expect(SPAN_CLASS[2]).toBe("col-span-6 sm:col-span-2");
    expect(SPAN_CLASS[3]).toBe("col-span-6 sm:col-span-3");
    expect(SPAN_CLASS[6]).toBe("col-span-6");
  });
});

function Harness({ fields }: { fields: FieldSpec[] }) {
  const form = useForm<FieldValues>({ defaultValues: {} });
  return <RenderFields fields={fields} form={form} />;
}

describe("Field và RenderFields", () => {
  it("trường không bắt buộc có '(không bắt buộc)', trường bắt buộc giữ sr-only 'bắt buộc' và không có dấu *", () => {
    render(<><Field label="Email" htmlFor="email"><input id="email" /></Field><Field label="Họ và tên" htmlFor="ten" required><input id="ten" /></Field></>);
    expect(screen.getByLabelText("Email (không bắt buộc)")).toHaveAttribute("id", "email");
    expect(screen.getByText("bắt buộc")).toHaveClass("sr-only");
    expect(screen.queryByText("*")).not.toBeInTheDocument();
  });
  it("RenderFields đặt ô vào lưới 6 cột theo span", () => {
    const { container } = render(<Harness fields={[{ name: "a", label: "A", type: "text" }, { name: "b", label: "B", type: "textarea" }]} />);
    const grid = container.firstElementChild!;
    expect(grid.className).toContain("grid-cols-6");
    expect(grid.children[0]!.className).toContain("sm:col-span-3");
    expect(grid.children[1]!.className).toContain("col-span-6");
  });
  it("FormSection: legend chứa h2 nhận focus được, tên nhóm giữ nguyên", () => {
    render(<FormSection id="nhan-dang" title="Nhận dạng"><p>x</p></FormSection>);
    expect(screen.getByRole("group", { name: "Nhận dạng" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Nhận dạng" })).toHaveAttribute("tabindex", "-1");
  });
});
