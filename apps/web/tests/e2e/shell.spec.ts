import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("sidebar theo vai trò: chỉ huy không có nhóm Hệ thống", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tong-quan");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link", { name: "Giám sát tuần tra" })).toBeVisible();
  await expect(nav.getByText("Hệ thống")).toHaveCount(0);
});

test("mục đề xuất có nhãn Đề xuất", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link", { name: "Lương" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Sắp triển khai (4)" }).click();
  await expect(nav.getByRole("button", { name: "Sắp triển khai (4)" })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Lương" })).toBeVisible();
});

test("đổi phạm vi được giữ sau khi tải lại", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await page.getByRole("combobox", { name: "Phạm vi dữ liệu" }).click();
  await page.getByRole("option", { name: "Chi nhánh TP. Hồ Chí Minh" }).click();
  await expect(page.getByRole("combobox", { name: "Phạm vi dữ liệu" })).toContainText("Chi nhánh TP. Hồ Chí Minh");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Phạm vi dữ liệu" })).toContainText("Chi nhánh TP. Hồ Chí Minh");
});

test("Ctrl+K mở tìm nhanh và điều hướng", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Tìm nhân viên, mục tiêu hoặc lệnh").fill("Hồ sơ nhân sự");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/nhan-su$/);
});

test("module Đợt 3 đã có màn, không còn trang đang xây dựng", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  for (const path of ["/phan-ca", "/luong", "/hop-dong"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText(/Màn này thuộc đợt/)).toHaveCount(0);
  }
});

test("chuyển giao diện tối", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Đổi giao diện sáng/tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("không cuộn ngang ở 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = () => page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  await loginAs(page, IDS.users.admin);
  for (const path of ["/tong-quan", "/phan-ca"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const m = await overflow();
    expect(m.scrollWidth, `admin ${path}`).toBeLessThanOrEqual(m.innerWidth);
  }
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tong-quan");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const m = await overflow();
  expect(m.scrollWidth, "chỉ huy /tong-quan").toBeLessThanOrEqual(m.innerWidth);
});

for (const [w, h] of [[768, 1024], [1024, 768]] as const) {
  test(`không cuộn ngang ở ${w}px (thanh bên đang mở)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await loginAs(page, IDS.users.admin);
    for (const path of ["/tong-quan", "/phan-ca"]) {
      await page.goto(path);
      await expect(page.getByRole("combobox", { name: "Phạm vi dữ liệu" })).toBeVisible();
      const m = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      expect(m.scrollWidth, `admin ${path} @${w}`).toBeLessThanOrEqual(m.innerWidth);
    }
  });
}
