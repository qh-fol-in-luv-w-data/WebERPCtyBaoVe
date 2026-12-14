// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TodoList } from "@/components/mobile/todo-list";

it("mỗi việc là một link cao ≥ 48px, quá hạn có nhãn chữ", () => {
  render(<TodoList todos={[{ id: "a", kind: "weekly_report", title: "Nộp báo cáo tuần", detail: "Quá hạn từ 12:00 07/12/2026", href: "/m/bao-cao-tuan/2026-11-30", tone: "overdue", due: "2026-12-07" }]} />);
  const link = screen.getByRole("link", { name: /Nộp báo cáo tuần/ });
  expect(link).toHaveAttribute("href", "/m/bao-cao-tuan/2026-11-30");
  expect(link.className).toContain("min-h-12");
  expect(link).toHaveTextContent("Quá hạn từ 12:00 07/12/2026");
});
it("không có việc", () => {
  render(<TodoList todos={[]} />);
  expect(screen.getByText("Không có việc nào đang chờ.")).toBeVisible();
});
