import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("bảo vệ đăng nhập app → Hôm nay có 4 ô cần chụp, ô kế tiếp 22:00 → Tuần tra liệt kê ô theo khung giờ", async ({ page }) => {
  await page.goto("/m/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("baove.s01");
  await page.getByLabel("Mật khẩu").fill("Baove@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/m$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hôm nay" })).toBeVisible();
  await expect(page.getByText(/^An Phú Tower \(demo\) · .*\(Nhân viên bảo vệ\)$/)).toBeVisible();
  const open = page.getByTestId("o-can-chup");
  await expect(open).toHaveCount(4);
  await expect(open.first()).toContainText("Cổng chính");
  await expect(open.first()).toContainText("Hạn 22:00");
  await expect(open.first()).toContainText("Còn 28 phút");
  await expect(page.getByTestId("o-ke-tiep")).toContainText("Mở lúc 22:00");

  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Tuần tra" }).click();
  await expect(page).toHaveURL(/\/m\/tuan-tra$/);
  await expect(page.locator('[data-testid="o-tuan-tra"][data-state="open"]')).toHaveCount(4);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText("20:00–22:00");
  await expect(page.locator('[data-testid="o-tuan-tra"][data-state="open"]').first()).toContainText("Đang mở");
  await expect(page.locator('[data-testid="o-tuan-tra"][data-state="upcoming"]').first()).toContainText("Chưa tới giờ");
});

test("tab Lịch ca hiện ca của mình, Học tập mở danh sách khóa; Tài khoản có đăng xuất", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/lich-ca");
  await expect(page.getByRole("heading", { level: 1, name: "Lịch ca" })).toBeVisible();
  await expect(page.getByTestId("the-ca")).toHaveCount(3);
  await page.goto("/m/hoc-tap");
  await expect(page.getByRole("heading", { level: 1, name: "Học tập" })).toBeVisible();
  await page.goto("/m/tai-khoan");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/m\/dang-nhap$/);
});

test("chưa đăng nhập vào /m → trang đăng nhập app; quản trị vào /m → không có quyền", async ({ page }) => {
  await page.goto("/m");
  await expect(page).toHaveURL(/\/m\/dang-nhap$/);
  await loginAs(page, IDS.users.admin);
  await page.goto("/m");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("quản trị mở /m/lich-ca → không có quyền", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/m/lich-ca");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("không cuộn ngang ở 390×844 trên các trang app", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/m/dang-nhap");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByLabel("Tên đăng nhập").fill("baove.s01");
  await page.getByLabel("Mật khẩu").fill("Baove@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  for (const path of ["/m", "/m/tuan-tra", "/m/tai-khoan"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
  }
});
