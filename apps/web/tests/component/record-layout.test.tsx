// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";

const tabs = [
  { value: "cong-tac", label: "Công tác", content: <p>Nội dung công tác</p> },
  { value: "ca-nhan", label: "Cá nhân", content: <p>Nội dung cá nhân</p> },
];
const activity = [{ id: "a1", occurredAt: "2026-12-10T21:30:00+07:00", userId: "u1", action: "employee.update", entityType: "employee", entityId: "e1", summary: "Sửa địa chỉ", before: null, after: null }];

describe("RecordLayout", () => {
  it("mở tab đầu tiên mặc định và đổi tab", async () => {
    render(<RecordLayout header={<RecordHeader title="Nguyễn Văn An" />} tabs={tabs} activity={activity} users={{ u1: "Phòng Nhân sự" }} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.getByRole("heading", { level: 1, name: "Nguyễn Văn An" })).toBeInTheDocument();
    expect(screen.getByText("Nội dung công tác")).toBeVisible();
    await userEvent.click(screen.getByRole("tab", { name: "Cá nhân" }));
    expect(screen.getByText("Nội dung cá nhân")).toBeVisible();
  });
  it("đọc tab từ URL", () => {
    render(<RecordLayout header={<RecordHeader title="X" />} tabs={tabs} activity={[]} users={{}} />, { wrapper: withNuqsTestingAdapter({ searchParams: "?tab=ca-nhan" }) });
    expect(screen.getByRole("tab", { name: "Cá nhân" })).toHaveAttribute("aria-selected", "true");
  });
  it("tab không được truyền thì không có trong DOM", () => {
    render(<RecordLayout header={<RecordHeader title="X" />} tabs={tabs.slice(0, 1)} activity={[]} users={{}} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.queryByRole("tab", { name: "Cá nhân" })).not.toBeInTheDocument();
  });
  it("có dòng thời gian hoạt động", () => {
    render(<RecordLayout header={<RecordHeader title="X" />} tabs={tabs} activity={activity} users={{ u1: "Phòng Nhân sự" }} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.getAllByText("Sửa địa chỉ").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Phòng Nhân sự · 10\/12\/2026 21:30/).length).toBeGreaterThan(0);
  });
  it("đầu hồ sơ phẳng: h1, ô số liệu là link, không còn dải meta", () => {
    render(<RecordHeader title="Nguyễn Văn An" stats={[{ id: "tham-nien", label: "Thâm niên", value: "3 năm" }, { id: "chung-chi", label: "Chứng chỉ NVBV", value: "Hết hạn 01/05/2029", href: "?tab=dao-tao" }]} />);
    expect(screen.getByRole("heading", { level: 1, name: "Nguyễn Văn An" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Chứng chỉ NVBV/ })).toHaveAttribute("href", "?tab=dao-tao");
    expect(screen.getByRole("list", { name: "Số liệu nhanh" })).toBeInTheDocument();
  });
});
