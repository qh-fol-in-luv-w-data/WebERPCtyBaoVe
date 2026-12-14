import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

async function reportTheft(page: Page) {
  await page.goto("/su-co/moi");
  const next = page.getByRole("button", { name: "Tiếp tục" });
  await page.getByLabel("Mục tiêu").selectOption(IDS.sites.s1);
  await page.getByLabel("Điểm tuần tra").selectOption({ label: "S01-P2 – Bãi xe" });
  await page.getByLabel("Giờ xảy ra").fill("20:15");
  await next.click();
  // Bước 2: chưa chọn thì không đi tiếp
  await next.click();
  await expect(page.getByText("Chọn loại sự cố")).toBeVisible();
  await page.getByLabel("Loại sự cố").selectOption("Mất trộm, mất tài sản");
  await page.getByLabel("Mức độ").selectOption("high");
  await next.click();
  await page.getByLabel("Diễn biến").fill("Khách báo mất xe máy tại bãi B1, camera thấy người lạ dắt xe.");
  await next.click();
  await page.getByLabel("Thiệt hại").fill("01 xe máy");
  await next.click();
  await next.click();
  await page.getByLabel("Tệp đính kèm").setInputFiles({ name: "camera-b1.mp4", mimeType: "video/mp4", buffer: Buffer.from("x") });
  await expect(page.getByTestId("xem-lai")).toContainText("20:15 10/12/2026");
  await page.getByRole("button", { name: "Gửi báo cáo sự cố" }).click();
  await expect(page).toHaveURL(/\/su-co\/inc-\d+$/);
}

test("chỉ huy báo sự cố → quản lý giao việc → chỉ huy hoàn thành → quản lý đóng sự cố", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await reportTheft(page);
  const url = page.url();
  await expect(page.locator("#noi-dung")).toContainText("camera-b1.mp4");
  await expect(page.getByRole("button", { name: "Giao việc khắc phục" })).toHaveCount(0); // chỉ huy không giao việc
  await expect(page.getByRole("button", { name: "Đóng sự cố" })).toHaveCount(0);

  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await page.getByRole("button", { name: "Giao việc khắc phục" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Nội dung việc").fill("Trích xuất camera, báo công an");
  await dlg.getByRole("button", { name: "Giao việc" }).click();
  await expect(dlg).toHaveCount(0);
  const main = page.locator("#noi-dung");
  await expect(main.locator('[data-slot="status-chip"]', { hasText: "Đang xử lý" })).toBeVisible();
  await expect(page.getByText("Còn 1 việc chưa xong nên chưa đóng được sự cố.")).toBeVisible();

  // Chỉ huy thấy việc trên board và hoàn thành tại đó
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/su-co?muc=viec");
  const card = page.getByRole("region", { name: /^Mở/ }).locator("li", { hasText: "Trích xuất camera" });
  await card.getByRole("button", { name: /^Hoàn thành/ }).click();
  await page.getByRole("dialog").getByLabel("Kết quả xử lý").fill("Đã nộp dữ liệu camera cho công an");
  await page.getByRole("dialog").getByRole("button", { name: "Hoàn thành" }).click();
  await expect(page.getByRole("region", { name: /^Xong/ })).toContainText("Trích xuất camera");

  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await expect(page.getByText("Đã nộp dữ liệu camera cho công an")).toBeVisible();
  await page.getByRole("button", { name: "Đóng sự cố" }).click();
  await page.getByRole("dialog").getByLabel("Kết quả xử lý").fill("Công an đã thu hồi xe, trả khách");
  await page.getByRole("dialog").getByRole("button", { name: "Đóng sự cố" }).click();
  await expect(main.locator('[data-slot="status-chip"]', { hasText: "Đã xử lý" })).toBeVisible();
  await expect(page.locator("#ket-qua")).toContainText("Công an đã thu hồi xe, trả khách");
  await page.goto("/su-co");
  await expect(page.getByRole("row", { name: /Mất trộm, mất tài sản/ })).toContainText("Đã xử lý");
});

test("phạm vi: chỉ huy S01 không mở được sự cố của mục tiêu khác; nhân sự không vào được màn", async ({ page }) => {
  const other = seedNow().incidents.find((i) => i.siteId !== IDS.sites.s1)!;
  await loginAs(page, IDS.users.commanderS1);
  await page.goto(`/su-co/${other.id}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
  await loginAs(page, IDS.users.hr);
  await page.goto("/su-co");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("link sự cố từ ô tuần tra mở đúng chi tiết; thêm việc trực tiếp hiện ở bảng", async ({ page }) => {
  const inc = seedNow().incidents.find((i) => i.siteId === IDS.sites.s1 || i.siteId === IDS.sites.s2 || i.siteId === IDS.sites.s3)!;
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/su-co?ma=${inc.id}`);
  await expect(page).toHaveURL(new RegExp(`/su-co/${inc.id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(inc.id.replace("inc-", "SC-"));
  await page.goto("/su-co?muc=viec&kieu=bang");
  await page.getByRole("button", { name: "Thêm việc" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Mục tiêu").selectOption(IDS.sites.s2);
  await dlg.getByLabel("Nội dung việc").fill("Sơn lại vạch kẻ bãi xe");
  await dlg.getByLabel("Người xử lý").selectOption(IDS.users.managerHn);
  await dlg.getByRole("button", { name: "Giao việc" }).click();
  await expect(page.getByRole("row", { name: /Sơn lại vạch kẻ bãi xe/ })).toContainText("Giao trực tiếp");
});
