import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("chưa đăng nhập bị chuyển về trang đăng nhập", async ({ page }) => {
  await page.goto("/tong-quan");
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page.getByRole("heading", { name: "Đăng nhập bản demo" })).toBeVisible();
});

test("đăng nhập quản lý chi nhánh vào tổng quan", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByRole("button", { name: /Quản lý CN Hà Nội/ }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
  await expect(page.getByTestId("current-user")).toContainText("Quản lý CN Hà Nội");
});

test("đăng nhập bảo vệ vào app di động", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.locator(`button[value="${IDS.users.guardS1}"]`).click();
  await expect(page).toHaveURL(/\/m$/);
});

test("đăng xuất xóa phiên", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByRole("button", { name: /Quản trị hệ thống/ }).click();
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await page.goto("/tong-quan");
  await expect(page).toHaveURL(/\/dang-nhap$/);
});
