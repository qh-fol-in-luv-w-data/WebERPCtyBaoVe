// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";

const VARIANTS = ["default", "destructive", "outline", "secondary", "ghost", "link"] as const;

/** Ruling 15-10: vòng focus của nút là --ring đặc (đã kiểm ≥ 3:1 với nền trang và bề mặt trong contrast-tokens), có khoảng hở nền trang */
describe("Button focus", () => {
  it.each(VARIANTS)("variant %s có vòng focus --ring đặc, không mờ", (variant) => {
    render(<Button variant={variant}>Lưu</Button>);
    const cls = screen.getByRole("button", { name: "Lưu" }).className.split(/\s+/);
    expect(cls).toEqual(expect.arrayContaining([
      "focus-visible:ring-2", "focus-visible:ring-ring", "focus-visible:ring-offset-2", "focus-visible:ring-offset-background",
    ]));
    expect(cls.filter((c) => /^(dark:)?focus-visible:ring-[a-z-]+\/\d+$/.test(c))).toEqual([]);
  });
});
