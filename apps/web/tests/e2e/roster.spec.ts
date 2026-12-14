import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

// Đồng hồ demo: thứ Năm 10/12/2026 21:32. Tuần sau bắt đầu 14/12; lịch S01 tuần sau là nháp có 1 lỗi.
test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("Phân ca: sửa lỗi nghỉ giữa ca rồi công bố lịch nháp, bảng tổng hiện Đã công bố", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/phan-ca?tuan=2026-12-14");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Nháp");
  await page.getByRole("link", { name: "An Phú Tower" }).click();
  await expect(page.getByRole("button", { name: /Công bố lịch \(1 lỗi\)/ })).toBeDisabled();
  await expect(page.locator("#loi")).toContainText("chỉ nghỉ");
  // Ô lỗi ngày thứ Ba: bấm chip ca, bỏ ca
  await page.locator("td[aria-describedby]").filter({ has: page.getByRole("button", { name: /T3 15\/12/ }) }).getByTestId("chip-ca").first().click();
  await page.getByRole("button", { name: "Bỏ ca" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Bỏ ca" }).click();
  await expect(page.locator("td[aria-describedby]")).toHaveCount(0);
  await page.getByRole("button", { name: "Công bố lịch" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("cảnh báo");
  await expect(page.getByRole("alertdialog")).toContainText(/Thiếu 1 người/);
  await page.getByRole("alertdialog").getByRole("button", { name: "Công bố" }).click();
  await expect(page.getByText("Đã công bố", { exact: true }).first()).toBeVisible();
  await page.goto("/phan-ca?tuan=2026-12-14");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Đã công bố");
});

test("Đơn nghỉ → thay người: ca vắng chưa thay giảm 1", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/phan-ca");
  await expect(page.getByTestId("kpi-vang")).toContainText("1");
  await page.locator("#ca-vang").getByRole("link").first().click();
  await page.getByRole("button", { name: /vắng/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Chọn .* thay ca$/ }).first().click();
  await expect(page.getByText(/đã nhận ca thay/)).toBeVisible();
  await page.goto("/phan-ca");
  await expect(page.getByTestId("kpi-vang")).toContainText("0");
});

test("Đơn nghỉ: chỉ huy từ chối phải ghi lý do", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/phan-ca/don");
  await page.getByRole("button", { name: /^Từ chối đơn nghỉ/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Từ chối" }).click();
  await expect(page.getByRole("dialog")).toContainText("Ghi lý do từ chối");
  await page.getByRole("dialog").getByLabel("Lý do từ chối").fill("Tuần này mục tiêu thiếu người");
  await page.getByRole("dialog").getByRole("button", { name: "Từ chối" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
