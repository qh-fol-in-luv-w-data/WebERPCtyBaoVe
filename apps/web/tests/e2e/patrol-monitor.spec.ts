import { expect, test } from "@playwright/test";
import { computeSlotStatus, summarizeStatuses } from "@/lib/domain/patrol";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { formatPercent } from "@/lib/domain/format";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("KPI tuân thủ hôm nay khớp dữ liệu, số ô trên lưới khớp tổng", async ({ page }) => {
  const db = seedNow();
  const now = new Date(DEMO_NOW);
  const statuses = db.slots.filter((s) => s.slotDate === "2026-12-10").map((s) => computeSlotStatus(s, db.submissions.find((x) => x.slotId === s.id), now));
  const sum = summarizeStatuses(statuses);
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra");
  await expect(page.getByTestId("kpi-compliance")).toContainText(formatPercent(sum.compliancePct));
  await expect(page.getByTestId("kpi-missed")).toContainText(String(sum.missed));
  await expect(page.locator("[data-slot-id]")).toHaveCount(sum.total);
  await expect(page.locator('[data-status="missed"]')).toHaveCount(sum.missed);
});

test("bấm ô đúng giờ mở sheet có ảnh, giờ thiết bị, giờ server; Esc đóng và xóa tham số", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra?ngay=2026-12-09");
  const cell = page.locator('a[data-status="on_time"]').first();
  const slotId = await cell.getAttribute("data-slot-id");
  await cell.click();
  await expect(page).toHaveURL(/o=/);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("img", { name: /Ảnh tuần tra/ }).first()).toBeVisible();
  await expect(sheet.getByText("Giờ thiết bị", { exact: true })).toBeVisible();
  await expect(sheet.getByText("Giờ server nhận", { exact: true })).toBeVisible();
  await expect(sheet.getByText("Đúng giờ", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).not.toHaveURL(/o=/);
  await expect(page.locator(`a[data-slot-id="${slotId}"]`)).toBeFocused();
});

test("chỉ huy chỉ thấy lưới mục tiêu mình; gõ URL mục tiêu khác bị chặn", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tuan-tra");
  await expect(page.locator("#noi-dung").getByRole("heading", { level: 2 })).toHaveText(["An Phú Tower (demo)", "Ngoại lệ cần xử lý"]);
  await page.goto(`/tuan-tra?muc-tieu=${IDS.sites.s4}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("lọc dự án qua URL và bộ chọn", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra");
  await page.getByLabel("Dự án").selectOption(IDS.projects.p1);
  await expect(page).toHaveURL(/du-an=p-01/);
  await expect(page.getByRole("table")).toHaveCount(2);
});

test("ở 390px lưới cuộn trong khung riêng, trang không cuộn ngang", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra");
  await expect(page.locator("[data-slot-id]").first()).toBeAttached();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
