import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("quản lý thấy mục tiêu chưa nộp và thư nhắc; duyệt báo cáo chờ duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan");
  await expect(page.getByTestId("kpi-da-nop")).toContainText("2/3");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Quá hạn");
  await expect(page.locator("#thu-nhac").getByTestId("thu-di")).toHaveCount(1);
  await page.getByRole("link", { name: "An Phú Riverside (demo)" }).click();
  await expect(page.locator("#noi-dung-bao-cao")).toContainText("Thiếu 1 người ca đêm thứ Năm.");
  // Thứ tự theo spec 6.5: Nội dung → Sự cố trong tuần → Tồn đọng
  await expect(page.locator("#su-co-trong-tuan")).toContainText("Sự cố trong tuần");
  await page.getByRole("button", { name: "Duyệt", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Nhận xét").fill("Đã ghi nhận, bổ sung người tuần tới");
  await page.getByRole("dialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.locator("#phe-duyet")).toContainText("Đã ghi nhận, bổ sung người tuần tới");
  await expect(page.getByRole("button", { name: "Duyệt", exact: true })).toHaveCount(0);
  await page.goto("/bao-cao-tuan");
  await expect(page.getByTestId("kpi-cho-duyet")).toContainText("0");
});

test("quản trị sửa mẫu tạo phiên bản mới; quản lý không vào được màn mẫu", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/bao-cao-tuan/mau");
  await page.getByRole("button", { name: "Thêm mục" }).click();
  await page.getByLabel(/^Mục 9/).fill("Vệ sinh chốt trực sạch sẽ");
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  await expect(page.getByText("Đang dùng phiên bản 2.")).toBeVisible();
  await expect(page.getByTestId("muc-mau")).toHaveCount(9);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan/mau");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
