import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await loginAs(page, IDS.users.hr);
});

test("DataTable không ghi URL liên tục (không còn vòng lặp replaceState)", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __rs: number };
    w.__rs = 0;
    const orig = history.replaceState;
    history.replaceState = function (...a: Parameters<typeof orig>) { w.__rs++; return orig.apply(this, a); };
  });
  await page.goto("/nhan-su");
  await expect(page.getByRole("row").nth(1)).toBeVisible();
  await page.waitForTimeout(2000); // đo khoảng im lặng sau tải: không có tín hiệu sẵn sàng nào để chờ thay thế
  expect(await page.evaluate(() => (window as unknown as { __rs: number }).__rs)).toBeLessThanOrEqual(2);
});

test("đang ở ?trang=2, tìm kiếm thì bỏ trang khỏi URL và về trang 1", async ({ page }) => {
  await page.goto("/nhan-su?trang=2");
  await expect(page.getByText(/^Trang 2\//)).toBeVisible();
  await page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại").fill("NV0002");
  await expect(page).not.toHaveURL(/trang=/);
  await expect(page.getByText(/^Trang 1\//)).toBeVisible();
  await expect(page.getByRole("cell", { name: "NV0002" })).toBeVisible();
});

test("liên kết sâu ?trang=99 tự về trang hợp lệ và có dòng", async ({ page }) => {
  await page.goto("/nhan-su?trang=99");
  await expect(page.getByRole("row").nth(1)).toBeVisible();
  const label = await page.getByText(/^Trang \d+\/\d+$/).textContent();
  const [, cur, total] = /Trang (\d+)\/(\d+)/.exec(label!)!;
  expect(Number(cur)).toBeLessThanOrEqual(Number(total));
  expect(Number(cur)).toBe(Number(total));
});
