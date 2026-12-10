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

// Dùng guardS4 (mục tiêu khác) để chứng minh lượt chụp của A không bị B gửi hay thấy
test("máy dùng chung: A xếp hàng rồi đăng xuất (có hộp thoại xác nhận), B đăng nhập chỉ thấy số lượt thuộc tài khoản khác và không có request gửi clientId của A; A đăng nhập lại thì được gửi", async ({ page, context }) => {
  const sentIds: string[] = [];
  let blockSend = true;
  await page.route("**/api/m/submissions", (route) => {
    sentIds.push(route.request().postDataJSON().clientId);
    return blockSend ? route.abort("failed") : route.continue();
  });
  await queueOneOffline(page, context);
  const aClientId = sentIds.length === 0 ? null : sentIds[0];
  expect(aClientId).toBeNull();   // offline: chưa có request nào
  await context.setOffline(false);

  await page.goto("/m/tai-khoan");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Còn 1 lượt chụp chưa gửi. Nếu đăng xuất, chúng sẽ được gửi khi bạn đăng nhập lại.");
  await confirm.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/m\/dang-nhap/);
  const idOfA = sentIds[0];   // trang tuần tra đã thử gửi một lần (bị chặn mạng) trước khi đăng xuất
  const before = sentIds.length;

  await page.locator(`button[name="userId"][value="${IDS.users.guardS4}"]`).click();
  await expect(page).not.toHaveURL(/dang-nhap/);
  await page.goto("/m/dong-bo");
  await expect(page.getByTestId("hang-doi-khac")).toHaveText("Có 1 lượt chụp thuộc tài khoản khác — đăng nhập đúng tài khoản để gửi.");
  await expect(page.getByTestId("muc-hang-doi")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Cổng chính");
  await expect(page.getByTestId("banner-mang")).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(sentIds.length).toBe(before);
  if (idOfA) expect(sentIds.slice(before)).not.toContain(idOfA);

  // Quay lại đúng tài khoản A: lượt chụp được gửi
  blockSend = false;
  await page.goto("/m/tai-khoan");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.locator(`button[name="userId"][value="${IDS.users.guardS1}"]`).click();
  await expect(page).not.toHaveURL(/dang-nhap/);
  await page.goto("/m/dong-bo");
  await expect(page.getByTestId("muc-hang-doi")).toContainText("Đã gửi");
  await expect(page.getByTestId("hang-doi-khac")).toHaveCount(0);
});

test("IndexedDB không dùng được: đăng xuất bấm được (không cảnh báo), màn Đồng bộ báo lỗi bộ nhớ", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true }); });
  await page.goto("/m/dong-bo");
  await expect(page.getByTestId("loi-bo-nho")).toHaveText("Không đọc được bộ nhớ trên máy — các lượt chụp sẽ không lưu được khi mất mạng.");
  await page.goto("/m/tai-khoan");
  const logout = page.getByRole("button", { name: "Đăng xuất" });
  await expect(logout).toBeEnabled();
  await logout.click();
  await expect(page).toHaveURL(/\/m\/dang-nhap/);
});
