import { expect, test, type Browser, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
});

async function openRow(page: Page, pointName: string) {
  await page.goto("/m/tuan-tra");
  const row = page.locator('[data-testid="o-tuan-tra"][data-state="open"]', { hasText: pointName });
  const slotId = (await row.getAttribute("data-slot-id"))!;
  await row.getByRole("button", { name: "Chụp" }).click();
  return { slotId, dialog: page.getByRole("dialog") };
}
async function adminPage(browser: Browser) {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const p = await ctx.newPage();
  await loginAs(p, IDS.users.admin);
  return p;
}

test("chụp ảnh camera giả → An toàn → gửi → app Đúng giờ; web thấy ô đúng giờ có ảnh, giờ thiết bị và giờ server", async ({ page, browser }) => {
  const { slotId, dialog } = await openRow(page, "Cổng chính");
  await expect(dialog.getByRole("heading", { name: "Cổng chính · S01-P1" })).toBeVisible();
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await expect(dialog.getByRole("img", { name: "Ảnh đã chụp 1" })).toBeVisible();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã ghi nhận")).toBeVisible();
  await expect(dialog.getByText("Đúng giờ")).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  const row = page.locator(`[data-slot-id="${slotId}"]`);
  await expect(row).toHaveAttribute("data-state", "done");
  await expect(row).toContainText("Đúng giờ");

  const admin = await adminPage(browser);
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}&o=${encodeURIComponent(slotId)}`);
  const sheet = admin.getByRole("dialog");
  await expect(sheet.getByText("Đúng giờ")).toBeVisible();
  await expect(sheet.getByRole("img", { name: /Ảnh tuần tra Cổng chính/ })).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:32")).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:30")).toBeVisible();
});

test("dùng lại đúng file ảnh đã gửi cho ô khác → Ảnh đã được sử dụng, ô kia vẫn đang mở", async ({ page }) => {
  let firstPhotos: unknown;
  page.on("request", (r) => { if (r.url().endsWith("/api/m/submissions") && !firstPhotos) firstPhotos = r.postDataJSON().photos; });
  let { dialog } = await openRow(page, "Cổng chính");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã ghi nhận")).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();

  // Lượt sau: thay ảnh trong yêu cầu bằng đúng ảnh đã gửi (mô phỏng chọn lại file cũ)
  await page.route("**/api/m/submissions", async (route) => {
    const body = route.request().postDataJSON();
    await route.continue({ postData: JSON.stringify({ ...body, photos: firstPhotos }) });
  });
  const second = await openRow(page, "Bãi xe");
  const slotId = second.slotId;
  dialog = second.dialog;
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Ảnh đã được sử dụng");
  await page.unroute("**/api/m/submissions");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(`[data-slot-id="${slotId}"]`)).toHaveAttribute("data-state", "open");
});

test("Không an toàn: thiếu mô tả bị chặn; đủ mô tả → ô Không an toàn, web thấy thêm một ô Không an toàn", async ({ page, browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/tong-quan");
  const before = Number((await admin.getByTestId("kpi-incidents").innerText()).match(/\d+/)![0]);

  const { slotId, dialog } = await openRow(page, "Kho/hầm kỹ thuật");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "Không an toàn" }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Chọn ít nhất một mục không an toàn")).toBeVisible();
  await expect(dialog.getByText("Mô tả tình huống không an toàn")).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Cửa/cổng đã khóa đúng quy định" }).check();
  await dialog.getByLabel(/^Mô tả tình huống/).fill("Cửa kho kỹ thuật không khóa, đã khóa lại và báo chỉ huy.");
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã ghi nhận")).toBeVisible();
  await expect(dialog.getByText("Không an toàn", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await expect(page.locator(`[data-slot-id="${slotId}"]`)).toContainText("Không an toàn");

  await admin.reload();
  await expect(admin.getByTestId("kpi-incidents")).toContainText(String(before + 1));
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}&o=${encodeURIComponent(slotId)}`);
  await expect(admin.getByRole("dialog").getByText("Cửa kho kỹ thuật không khóa, đã khóa lại và báo chỉ huy.").first()).toBeVisible();
});

test("bấm 'Chụp Cổng chính' ở Hôm nay mở thẳng hộp thoại chụp của ô đó", async ({ page }) => {
  await page.goto("/m");
  await page.getByRole("link", { name: "Chụp Cổng chính" }).click();
  await expect(page).toHaveURL(/\/m\/tuan-tra\?chup=/);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Cổng chính · S01-P1" })).toBeVisible();
});

test("mất phản hồi lần gửi đầu → gửi lại dùng đúng clientId cũ → Đã ghi nhận (không báo lỗi trùng)", async ({ page }) => {
  const ids: string[] = [];
  let first = true;
  await page.route("**/api/m/submissions", async (route) => {
    ids.push(route.request().postDataJSON().clientId);
    if (first) { first = false; await route.fetch(); await route.abort("failed"); return; }   // server đã ghi, phản hồi bị mất
    await route.continue();
  });
  const { dialog } = await openRow(page, "Cổng chính");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Không gửi được. Kiểm tra mạng rồi thử lại.");
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã ghi nhận")).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(ids[1]).toBe(ids[0]);
});

test("vùng chạm ≥ 44px: dòng mục không an toàn, nút Đóng của hộp thoại", async ({ page }) => {
  const { dialog } = await openRow(page, "Cổng chính");
  await dialog.getByRole("button", { name: "Không an toàn" }).click();
  const row = dialog.locator("label", { hasText: "Cửa/cổng đã khóa đúng quy định" });
  const close = dialog.locator('[data-slot="dialog-close"]');
  await expect.poll(async () => (await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect.poll(async () => (await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect.poll(async () => (await close.boundingBox())!.width).toBeGreaterThanOrEqual(44);
});

test("camera lỗi → nút Thử lại cao ≥ 44px", async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error("denied")); });
  const { dialog } = await openRow(page, "Cổng chính");
  const retry = dialog.getByRole("button", { name: "Thử lại" });
  await expect(retry).toBeVisible();
  // hộp thoại có hiệu ứng phóng to lúc mở nên chờ kích thước ổn định
  await expect.poll(async () => (await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("mất phản hồi lần gửi An toàn, rồi đổi sang Không an toàn → clientId mới, báo đã ghi nhận trước đó, ô vẫn là kết quả cũ", async ({ page }) => {
  const ids: string[] = [];
  let first = true;
  await page.route("**/api/m/submissions", async (route) => {
    ids.push(route.request().postDataJSON().clientId);
    if (first) { first = false; await route.fetch(); await route.abort("failed"); return; }
    await route.continue();
  });
  const { slotId, dialog } = await openRow(page, "Cổng chính");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Không gửi được. Kiểm tra mạng rồi thử lại.");
  await dialog.getByRole("button", { name: "Không an toàn" }).click();
  await dialog.getByRole("checkbox", { name: "Cửa/cổng đã khóa đúng quy định" }).check();
  await dialog.getByLabel(/^Mô tả tình huống/).fill("Phát hiện cửa không khóa.");
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByRole("alert")).toContainText("đã được ghi nhận trước đó");
  await expect(dialog.getByText("Đã ghi nhận", { exact: true })).toHaveCount(0);
  expect(ids).toHaveLength(2);
  expect(ids[1]).not.toBe(ids[0]);
  await page.keyboard.press("Escape");
  await page.reload();
  const row = page.locator(`[data-slot-id="${slotId}"]`);
  await expect(row).toHaveAttribute("data-state", "done");
  await expect(row).toContainText("Đúng giờ");
  await expect(row).not.toContainText("Không an toàn");
});
