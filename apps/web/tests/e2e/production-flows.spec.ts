import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

const U = IDS.users;
test.beforeEach(async ({ request }) => resetData(request));

test("bảo vệ tự đổi mật khẩu trên mobile /m/tai-khoan và đăng nhập lại bằng mật khẩu mới", async ({ page }) => {
  await loginAs(page, U.guardS1);
  await page.goto("/m/tai-khoan");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.locator("#pw-current").fill("Baove@2026");
  await dlg.locator("#pw-new").fill("BaoveMoi@2026");
  await dlg.locator("#pw-confirm").fill("BaoveMoi@2026");
  await dlg.getByRole("button", { name: "Lưu mật khẩu" }).click();
  await expect(page.getByText("Đã đổi mật khẩu.")).toBeVisible();

  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/m\/dang-nhap$/);

  await page.getByLabel("Tên đăng nhập").fill("baove.s01");
  await page.getByLabel("Mật khẩu").fill("BaoveMoi@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/m$/);
});

test("kế toán tải bảng lương Excel (.xlsx) từ trang chi tiết kỳ lương", async ({ page }) => {
  await loginAs(page, U.accountant);
  await page.goto("/luong/2026-11");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Xuất Excel" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("bang-luong-2026-11.xlsx");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const ch of stream!) chunks.push(Buffer.from(ch));
  const buf = Buffer.concat(chunks);
  expect(buf.subarray(0, 2).toString("ascii")).toBe("PK");
});

test("giao diện tự thích ứng trên mobile (390x844): hiện thanh điều hướng nhanh, không tràn ngang, chuyển sang /m được cho chỉ huy", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, U.commanderS1);
  await page.goto("/tong-quan");
  await expect(page.getByRole("navigation", { name: "Điều hướng nhanh di động" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: /Tài khoản:/ }).click();
  await page.getByRole("menuitem", { name: "Giao diện thực địa" }).click();
  await expect(page).toHaveURL(/\/m$/);

  await page.goto("/m/tai-khoan");
  await page.getByRole("link", { name: /Chuyển sang Web quản trị/ }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
});

test("endpoint health, manifest PWA, service worker hoạt động; cron từ chối khi thiếu secret", async ({ request }) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  const body = (await health.json()) as { ok: boolean; status: string };
  expect(body.ok).toBe(true);
  expect(body.status).toBe("healthy");

  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  const manifestJson = (await manifest.json()) as { name: string };
  expect(manifestJson.name).toBe("WebERP Bảo vệ");

  const sw = await request.get("/sw.js");
  expect(sw.status()).toBe(200);

  const icon = await request.get("/icons/icon-192.svg");
  expect(icon.status()).toBe(200);

  const cronRes = await request.post("/api/cron/run");
  expect([401, 404]).toContain(cronRes.status());
});
