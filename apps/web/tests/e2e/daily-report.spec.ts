import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("quản lý duyệt báo cáo s-02 → tạo link gửi KH → thu hồi", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-ngay");
  await expect(page.getByLabel("Ngày", { exact: true })).toHaveValue("09/12/2026");
  const row = page.getByRole("row", { name: /An Phú Riverside/ });
  await expect(row.getByText("Chờ duyệt")).toBeVisible();
  await row.getByRole("link", { name: "An Phú Riverside (demo)" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Báo cáo hoạt động ngày 09/12/2026" })).toBeVisible();
  await page.getByRole("button", { name: "Duyệt báo cáo" }).click();
  await page.getByRole("dialog").getByLabel("Ghi chú của chỉ huy").fill("Ca đêm ổn định, không phát sinh sự cố.");
  await page.getByRole("dialog").getByRole("button", { name: "Xác nhận duyệt" }).click();
  await expect(page.getByText(/Đã duyệt bởi Quản lý CN Hà Nội lúc 10\/12\/2026 21:30/)).toBeVisible();
  await expect(page.getByText("Ca đêm ổn định, không phát sinh sự cố.")).toBeVisible();

  await page.getByRole("button", { name: "Tạo link gửi KH" }).click();
  await page.getByRole("dialog").getByLabel("Người nhận").selectOption({ index: 1 });
  await page.getByRole("dialog").getByRole("button", { name: "Tạo link" }).click();
  const url = page.getByTestId("link-moi");
  await expect(url).toHaveText(/\/r\/[A-Za-z0-9_-]{32}$/);
  await page.keyboard.press("Escape");
  const links = page.locator("#link-gui-kh");
  await expect(links.getByText("Còn hiệu lực")).toBeVisible();

  await links.getByRole("button", { name: "Thu hồi" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi link" }).click();
  await expect(links.getByText("Đã thu hồi")).toBeVisible();
  // Review cuối S10 (M10): nút Thu hồi biến mất → focus về tiêu đề nhóm, không rơi về body
  await expect(page.getByRole("heading", { name: "Link đã gửi khách hàng" })).toBeFocused();
});

test("chỉ huy xem được báo cáo mục tiêu mình nhưng không có nút duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/bao-cao-ngay");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("link", { name: "An Phú Tower (demo)" }).click();
  await expect(page.getByText(/Đã duyệt bởi Quản lý CN Hà Nội/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Duyệt báo cáo" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tạo link gửi KH" })).toHaveCount(0);
});
