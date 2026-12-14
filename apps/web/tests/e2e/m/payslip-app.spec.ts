import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("phiếu lương: chỉ kỳ đã khóa, mở từ Tài khoản, đủ 6 khối", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/tai-khoan");
  await page.getByRole("link", { name: "Phiếu lương" }).click();
  const links = page.getByRole("main").getByRole("link", { name: /Tháng/ });
  await expect(links).toHaveCount(1);
  await expect(links.first()).toContainText("Tháng 11/2026");
  await links.first().click();
  for (const id of ["dau-phieu", "gio-cong", "thu-nhap", "khau-tru", "thuc-linh", "can-cu"]) await expect(page.getByTestId(`phieu-${id}`)).toBeVisible();
  // Phiếu người khác: 404, không lộ phiếu có tồn tại
  const res = await page.goto("/m/phieu-luong/ps-2026-11-NV0005");
  expect(res?.status()).toBe(404);
});
