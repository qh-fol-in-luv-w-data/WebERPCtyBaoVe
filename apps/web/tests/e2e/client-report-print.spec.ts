import { expect, test } from "@playwright/test";
import { DEMO_TOKENS } from "@/lib/mock/fixtures";
import { resetData } from "./helpers";

test("bản in /r: ẩn nút Tải PDF, nền trắng, ô lưới giữ màu", async ({ page, request }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeHidden();
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBg).toMatch(/rgb\(255, 255, 255\)|rgba\(0, 0, 0, 0\)/);
  const cell = page.locator("[data-slot-id][data-status='on_time']").first();
  await expect(cell).toBeVisible();
  expect(await cell.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.setViewportSize({ width: 794, height: 1123 }); // A4 ở 96dpi
  await page.screenshot({ path: "tests/e2e/__screenshots__/kh-bao-cao-in.png", fullPage: true });
});
