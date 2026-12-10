import { expect, test } from "@playwright/test";

test("trang chủ trả về tiêu đề WebERP", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(/WebERP Bảo vệ/);
});
