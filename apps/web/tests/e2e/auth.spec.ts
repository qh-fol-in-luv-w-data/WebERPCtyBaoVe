import { expect, test } from "@playwright/test";
import { resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("chưa đăng nhập bị chuyển về trang đăng nhập", async ({ page }) => {
  await page.goto("/tong-quan");
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
  await expect(page.getByLabel("Mật khẩu")).toBeVisible();
});

test("sai mật khẩu bị chặn và hiện thông báo lỗi", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill("SaiMatKhau");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?loi=sai$/);
  await expect(page.getByText("Tên đăng nhập hoặc mật khẩu không đúng")).toBeVisible();
});

test("đăng nhập quản lý chi nhánh vào tổng quan", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("quanly.hn");
  await page.getByLabel("Mật khẩu").fill("Quanly@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
  await expect(page.getByTestId("current-user")).toContainText("Quản lý CN Hà Nội");
});

test("đăng nhập bảo vệ vào app di động", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("baove.s01");
  await page.getByLabel("Mật khẩu").fill("Baove@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/m$/);
});

test("đăng xuất xóa phiên", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill("Admin@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await page.goto("/tong-quan");
  await expect(page).toHaveURL(/\/dang-nhap$/);
});
