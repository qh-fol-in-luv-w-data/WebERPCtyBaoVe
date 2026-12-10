// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field, FieldRow, FormSection } from "@/components/patterns/field";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiCard } from "@/components/patterns/kpi-card";

describe("Field", () => {
  it("gắn nhãn, đánh dấu bắt buộc và nối lỗi với input", () => {
    render(<Field label="Họ và tên" htmlFor="fullName" required error="Nhập họ và tên"><input id="fullName" aria-invalid aria-describedby="fullName-loi" /></Field>);
    const input = screen.getByLabelText(/Họ và tên/);
    expect(input).toHaveAttribute("aria-describedby", "fullName-loi");
    expect(screen.getByRole("alert")).toHaveTextContent("Nhập họ và tên");
    expect(screen.getByText("bắt buộc")).toHaveClass("sr-only");
  });
  it("FormSection có legend", () => {
    render(<FormSection title="Nhận dạng"><FieldRow><span>a</span></FieldRow></FormSection>);
    expect(screen.getByRole("group", { name: "Nhận dạng" })).toBeInTheDocument();
  });
});

describe("EmptyState và KpiCard", () => {
  it("EmptyState có tiêu đề, mô tả, hành động", () => {
    render(<EmptyState title="Chưa có hồ sơ nào" description="Tạo hồ sơ đầu tiên để bắt đầu." action={<button type="button">Tạo hồ sơ</button>} />);
    expect(screen.getByRole("heading", { name: "Chưa có hồ sơ nào" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo hồ sơ" })).toBeInTheDocument();
  });
  it("KpiCard hiện chênh lệch có ý nghĩa tốt/xấu bằng chữ", () => {
    render(<KpiCard label="Tuân thủ tuần tra" value="92,5%" delta={{ value: "+1,2 điểm", direction: "up", good: true }} />);
    expect(screen.getByText("92,5%")).toBeInTheDocument();
    expect(screen.getByText(/\+1,2 điểm/)).toBeInTheDocument();
    expect(screen.getByText("so với hôm qua")).toBeInTheDocument();
    expect(screen.getByText(/tốt/)).toBeVisible();
  });
  it("KpiCard hiện chữ xấu khi chênh lệch không tốt", () => {
    render(<KpiCard label="Ca bỏ lỡ" value="5" delta={{ value: "+2 ca", direction: "up", good: false }} />);
    expect(screen.getByText(/xấu/)).toBeVisible();
  });
});
