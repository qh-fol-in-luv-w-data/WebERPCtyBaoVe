import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
});

test("mất mạng → chụp 2 ô → có mạng: Chờ gửi → Đã gửi, giờ chụp giữ nguyên giờ lúc offline", async ({ page, context, request, browser }) => {
  await page.goto("/m/tuan-tra");
  await context.setOffline(true);
  await expect(page.getByTestId("banner-mang")).toContainText("Mất kết nối");

  const ids: string[] = [];
  for (const point of ["Cổng chính", "Bãi xe"]) {
    const row = page.locator('[data-testid="o-tuan-tra"][data-state="open"]', { hasText: point });
    ids.push((await row.getAttribute("data-slot-id"))!);
    await row.getByRole("button", { name: "Chụp" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
    await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
    await dialog.getByRole("button", { name: "Gửi" }).click();
    await expect(dialog.getByText("Đã lưu trên máy")).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng" }).click();
  }
  for (const id of ids) {
    await expect(page.locator(`[data-slot-id="${id}"]`)).toHaveAttribute("data-state", "queued");
    await expect(page.locator(`[data-slot-id="${id}"]`)).toContainText("Chờ gửi");
  }
  await expect(page.getByTestId("banner-mang")).toContainText("2 lượt chờ gửi");

  // 18 phút sau mới có mạng: server nhận lúc 21:50, giờ chụp vẫn là 21:32
  await setClock(request, "2026-12-10T21:50:00+07:00");
  await page.clock.setFixedTime(new Date("2026-12-10T21:50:00+07:00"));
  await context.setOffline(false);
  await expect(page.getByTestId("banner-mang")).toHaveCount(0);
  for (const id of ids) await expect(page.locator(`[data-slot-id="${id}"]`)).toContainText("Đúng giờ");

  await page.goto("/m/dong-bo");
  const items = page.getByTestId("muc-hang-doi");
  await expect(items).toHaveCount(2);
  for (const i of [0, 1]) {
    await expect(items.nth(i)).toContainText("Đã gửi");
    await expect(items.nth(i)).toContainText("Chụp lúc 10/12/2026 21:32");
  }

  const admin = await (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();
  await loginAs(admin, IDS.users.admin);
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}&o=${encodeURIComponent(ids[0]!)}`);
  const sheet = admin.getByRole("dialog");
  await expect(sheet.getByText("Đúng giờ")).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:32")).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:50")).toBeVisible();
  await expect(sheet.getByText("Giờ server nhận chênh 18 phút so với giờ thiết bị")).toBeVisible();
});

async function queueOneOffline(page: import("@playwright/test").Page, context: import("@playwright/test").BrowserContext) {
  await page.goto("/m/tuan-tra");
  await context.setOffline(true);
  const row = page.locator('[data-testid="o-tuan-tra"][data-state="open"]', { hasText: "Cổng chính" });
  await row.getByRole("button", { name: "Chụp" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã lưu trên máy")).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
}

test("server từ chối (4xx nghiệp vụ): mục chuyển Bị từ chối kèm thông báo server, không gửi lại", async ({ page, context }) => {
  let calls = 0;
  await page.route("**/api/m/submissions", (route) => { calls++; return route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ code: "TOO_LATE", error: "Đã quá thời gian ân hạn – ô bị tính bỏ sót. Báo chỉ huy nếu có lý do." }) }); });
  await queueOneOffline(page, context);
  await context.setOffline(false);
  await page.goto("/m/dong-bo");
  const item = page.getByTestId("muc-hang-doi");
  await expect(item).toContainText("Bị từ chối");
  await expect(item).toContainText("Đã quá thời gian ân hạn");
  await expect(page.getByTestId("banner-mang")).toHaveCount(0);
  const before = calls;
  await page.reload();
  await expect(item).toContainText("Bị từ chối");
  expect(calls).toBe(before);
});

test("hết phiên (401): giữ mục, hiện Đăng nhập lại để gửi, banner vẫn báo còn chờ", async ({ page, context }) => {
  await page.route("**/api/m/submissions", (route) => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ code: "UNAUTHENTICATED", error: "Phiên đăng nhập đã hết. Đăng nhập lại để gửi." }) }));
  await queueOneOffline(page, context);
  await context.setOffline(false);
  await page.goto("/m/dong-bo");
  const item = page.getByTestId("muc-hang-doi");
  await expect(item).toHaveCount(1);
  await expect(item).toContainText("Đăng nhập lại để gửi");
  await expect(page.getByTestId("banner-mang")).toContainText("1 lượt chờ gửi");
});
