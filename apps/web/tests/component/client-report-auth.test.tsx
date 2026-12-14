// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DailyReportView } from "@/components/reports/daily-report-view";
import { dailyReportDataFor, resolveAccessToken } from "@/lib/data/reports";
import { DEMO_TOKENS } from "@/lib/mock/fixtures";
import { getDb, getNow, resetDb } from "@/lib/mock/store";

vi.mock("@/app/dang-nhap/actions", () => ({ loginAs: vi.fn() }));
vi.mock("@/app/m/actions", () => ({ mobileLogin: vi.fn() }));

beforeEach(() => { resetDb({ now: "2026-12-10T21:32:00+07:00" }); });

function clientData() {
  const db = getDb();
  const access = resolveAccessToken(db, DEMO_TOKENS.s1Yesterday, getNow())!;
  return { data: dailyReportDataFor(db, access.report, getNow()), expires: access.link.expiresAt };
}

describe("DailyReportView (spec 6.2)", () => {
  it("đầu báo cáo mức Phẳng: không ô logo, h1 text-title, có nút Tải PDF", () => {
    const { data, expires } = clientData();
    const { container } = render(<DailyReportView data={data} variant="client" linkExpiresAt={expires} />);
    expect(container.querySelector(".bg-sidebar")).toBeNull();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveClass("text-title");
    expect(h1.textContent).toMatch(/^Báo cáo hoạt động ngày \d{2}\/\d{2}\/\d{4}$/);
    const header = container.querySelector("header")!;
    expect(header.className).not.toMatch(/\bborder\b|bg-card/);
    expect(within(header).getByRole("button", { name: "Tải PDF" })).toHaveClass("no-print");
    expect(container.querySelector('a[href^="/"]')).toBeNull();
  });

  it("phần mức Phẳng: giữ id, viền trên, tiêu đề text-group, không tách qua trang", () => {
    const { data } = clientData();
    const { container } = render(<DailyReportView data={data} variant="client" />);
    for (const id of ["tong-hop", "luoi-tuan-tra", "su-co", "anh", "bao-ve", "phe-duyet"]) {
      const s = container.querySelector(`section#${id}`)!;
      expect(s, id).not.toBeNull();
      expect(s).toHaveClass("border-t", "pt-5", "break-inside-avoid");
      expect(s.className).not.toMatch(/bg-card|rounded-xl/);
      expect(s.querySelector("h2")).toHaveClass("text-group");
    }
  });

  it("ảnh 2 cột ở màn hẹp, 3 cột từ 768px", () => {
    const { data } = clientData();
    const { container } = render(<DailyReportView data={data} variant="client" />);
    const ul = container.querySelector("section#anh ul");
    if (data.photos.length) expect(ul).toHaveClass("grid-cols-2", "md:grid-cols-3");
  });

  it("dấu Đã duyệt là khung viền on-time giữ màu khi in, cho xuống dòng", () => {
    const { data } = clientData();
    expect(data.approvedByName).toBeTruthy();
    const { container } = render(<DailyReportView data={data} variant="client" />);
    const stamp = screen.getByText(/^Đã duyệt bởi .+ lúc .+$/).closest("[data-print-keep-color]")!;
    expect(stamp).not.toBeNull();
    expect(stamp).toHaveClass("border-status-on-time-mark", "whitespace-normal", "max-w-full");
    expect(stamp.querySelector("svg")).toHaveClass("text-status-on-time-mark");
    expect(container.querySelector('#phe-duyet [data-slot="status-chip"]')).toBeNull();
  });
});

describe("Đăng nhập và Không có quyền (spec 6.3)", () => {
  it.each([
    ["/dang-nhap", async () => (await import("@/app/dang-nhap/page")).default, "Đăng nhập"],
    ["/m/dang-nhap", async () => (await import("@/app/m/dang-nhap/page")).default, "App tuần tra"],
  ])("%s: khung 400px, h1 text-title, form tên đăng nhập + mật khẩu, nút ≥48px trên mobile", async (path, load, title) => {
    const Page = await load();
    // Trang đăng nhập là async (đọc ?loi=..., H-3)
    const { container } = render(await Page({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector(".bg-sidebar")).toBeNull();
    const frame = container.querySelector(".surface-frame")!;
    expect(frame).toHaveClass("max-w-[400px]", "mx-auto", "w-full");
    expect(within(frame as HTMLElement).getByRole("heading", { level: 1 })).toHaveClass("text-title");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);

    expect(container.querySelectorAll('form button[name="userId"]')).toHaveLength(0);
    const usernameInput = container.querySelector('form input[name="username"]');
    const passwordInput = container.querySelector('form input[name="password"][type="password"]');
    expect(usernameInput).not.toBeNull();
    expect(passwordInput).not.toBeNull();
    if (path === "/m/dang-nhap") {
      expect(usernameInput).toHaveClass("h-12");
      expect(passwordInput).toHaveClass("h-12");
    }

    const buttons = container.querySelectorAll<HTMLButtonElement>("form button[type=submit]");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveTextContent("Đăng nhập");
    if (path === "/m/dang-nhap") expect(buttons[0]).toHaveClass("min-h-12");
  });

  it("/khong-co-quyen dùng cùng khung, giữ chữ và nút về trang chính", async () => {
    const Page = (await import("@/app/khong-co-quyen/page")).default;
    const { container } = render(<Page />);
    expect(container.querySelector(".surface-frame")).toHaveClass("max-w-[400px]");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Bạn không có quyền xem trang này");
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("text-title");
    expect(screen.getByRole("link", { name: "Về trang chính" })).toHaveAttribute("href", "/");
  });
});
