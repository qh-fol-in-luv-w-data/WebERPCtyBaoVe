import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("Lịch ca: thấy ca tuần này, xin nghỉ → đơn Chờ duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/lich-ca");
  await expect(page.getByTestId("the-ca")).toHaveCount(3);
  await page.getByRole("link", { name: "Xin nghỉ" }).click();
  await expect(page).toHaveURL(/\/m\/lich-ca\/xin-nghi$/);
  await page.getByLabel("Từ ngày").fill("12/12/2026");
  await page.getByLabel("Đến ngày").fill("12/12/2026");
  await page.getByLabel("Lý do").fill("Về quê có việc gia đình");
  await page.getByRole("button", { name: "Gửi đơn" }).click();
  await expect(page).toHaveURL(/\/m\/lich-ca$/);
  await expect(page.getByTestId("don-nghi").first()).toContainText("Chờ duyệt");
  // Tuần sau của S01 là lịch nháp: chưa hiện ca
  await page.getByRole("link", { name: "Tuần sau" }).click();
  await expect(page.getByTestId("the-ca")).toHaveCount(0);
});

test("Nhường ca: người nhận đồng ý trên app → đơn chuyển Chờ duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.guardS4);
  await page.goto("/m/lich-ca");
  const card = page.getByTestId("ca-duoc-nhuong");
  await expect(card).toHaveCount(1);
  await card.getByRole("button", { name: /^Nhận ca/ }).click();
  await expect(page.getByText("Đã nhận ca. Chờ chỉ huy duyệt.")).toBeVisible();
  await expect(page.getByTestId("ca-duoc-nhuong")).toHaveCount(0);
});

test("vùng chạm trên Lịch ca ≥ 48px", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/lich-ca");
  for (const el of await page.locator("main a, main button").all()) {
    const box = await el.boundingBox();
    if (box) expect(box.height, await el.innerText()).toBeGreaterThanOrEqual(48);
  }
});
