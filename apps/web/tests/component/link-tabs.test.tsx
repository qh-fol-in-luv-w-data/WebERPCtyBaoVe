// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { LinkTabs } from "@/components/patterns/link-tabs";

it("LinkTabs là điều hướng, mục đang mở có aria-current", () => {
  render(<LinkTabs label="Đào tạo" tabs={[{ href: "/dao-tao", label: "Lộ trình", active: true }, { href: "/dao-tao/khoa-hoc", label: "Khóa học", active: false, count: 5 }]} />);
  expect(screen.getByRole("navigation", { name: "Đào tạo" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Lộ trình" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Khóa học (5)" })).not.toHaveAttribute("aria-current");
});
