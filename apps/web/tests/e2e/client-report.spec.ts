import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

const guestPage = async (browser: import("@playwright/test").Browser) =>
  (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();

test("quản lý duyệt báo cáo s-02 → tạo link → khách mở không cần đăng nhập: số liệu khớp, có dấu Đã duyệt, không lối sang dữ liệu khác", async ({ page, browser }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-ngay/dr-S02-2026-12-09");
  const compliance = (await page.getByTestId("kpi-compliance").textContent())!;
  const missed = (await page.getByTestId("kpi-missed").textContent())!;
  const cells = await page.locator("[data-slot-id]").count();
  await page.getByRole("button", { name: "Duyệt báo cáo" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xác nhận duyệt" }).click();
  await page.getByRole("button", { name: "Tạo link gửi KH" }).click();
  await page.getByRole("dialog").getByLabel("Người nhận").selectOption({ index: 1 });
  await page.getByRole("dialog").getByRole("button", { name: "Tạo link" }).click();
  const path = new URL(await page.getByTestId("link-moi").innerText()).pathname;

  const guest = await guestPage(browser);
  const res = await guest.goto(path);
  expect(res!.status()).toBe(200);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Báo cáo hoạt động ngày 09/12/2026");
  await expect(guest.getByText("An Phú Land (demo) · An Phú Riverside (demo)")).toBeVisible();
  await expect(guest.getByText("Link xem báo cáo hiệu lực đến 17/12/2026 21:30")).toBeVisible();
  await expect(guest.getByTestId("kpi-compliance")).toHaveText(compliance);
  await expect(guest.getByTestId("kpi-missed")).toHaveText(missed);
  await expect(guest.locator("[data-slot-id]")).toHaveCount(cells);
  await expect(guest.getByText(/Đã duyệt bởi Quản lý CN Hà Nội lúc 10\/12\/2026 21:30/)).toBeVisible();
  await expect(guest.getByRole("button", { name: "Tải PDF" })).toBeVisible();
  expect(await guest.locator('a[href^="/"]').count()).toBe(0);
  await expect(guest.getByRole("navigation")).toHaveCount(0);
});

test("link mục tiêu A chỉ thấy A; link thu hồi, hết hạn, sai đều 404 'Link không còn hiệu lực'", async ({ page }) => {
  const ok = await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  expect(ok!.status()).toBe(200);
  await expect(page.getByText("An Phú Land (demo) · An Phú Tower (demo)")).toBeVisible();
  await expect(page.getByText("An Phú Riverside (demo)")).toHaveCount(0);
  await expect(page.getByText("Hòa Bình Mart Cầu Giấy (demo)")).toHaveCount(0);

  for (const token of [DEMO_TOKENS.s3Revoked, DEMO_TOKENS.s2Expired, "khong-phai-token-that-1234567890"]) {
    const res = await page.goto(`/r/${token}`);
    expect(res!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link không còn hiệu lực");
    await expect(page.getByText("Hòa Bình Mart Cầu Giấy (demo)")).toHaveCount(0);
    await expect(page.getByText("An Phú Riverside (demo)")).toHaveCount(0);
  }
});

test("quản lý thu hồi link đang dùng → khách mở lại thấy Link không còn hiệu lực", async ({ page, browser }) => {
  const guest = await guestPage(browser);
  expect((await guest.goto(`/r/${DEMO_TOKENS.s1Yesterday}`))!.status()).toBe(200);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-ngay/dr-S01-2026-12-09");
  await page.locator("#link-gui-kh").getByRole("button", { name: "Thu hồi" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi link" }).click();
  await expect(page.locator("#link-gui-kh").getByText("Đã thu hồi")).toBeVisible();
  const res = await guest.reload();
  expect(res!.status()).toBe(404);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Link không còn hiệu lực");
});

test("bảo mật: noindex, no-store, no-referrer; token sai dạng/sai/thu hồi/hết hạn cho cùng một trang chung; không lộ token ra link", async ({ page }) => {
  const ok = await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  expect(ok!.headers()["cache-control"] ?? "").toMatch(/no-store|no-cache|private/);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");

  const bodies: string[] = [];
  for (const token of [DEMO_TOKENS.s3Revoked, DEMO_TOKENS.s2Expired, "khong-phai-token-that-1234567890", "x", "%00%20" + "a".repeat(300)]) {
    const res = await page.goto(`/r/${token}`);
    expect(res!.status()).toBe(404);
    expect(res!.headers()["cache-control"] ?? "").toMatch(/no-store|no-cache|private/);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    bodies.push(await page.locator("main").innerText());
  }
  expect(new Set(bodies).size).toBe(1);
  expect(await page.locator('a[href^="/"]').count()).toBe(0);
});
