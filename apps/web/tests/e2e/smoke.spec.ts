import { expect, test } from "@playwright/test";

test("trang chủ chuyển tới đăng nhập khi chưa có phiên", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page).toHaveTitle(/WebERP Bảo vệ/);
});
