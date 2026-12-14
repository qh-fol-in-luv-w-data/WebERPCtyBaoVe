import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

async function fillItems(page: Page) {
  // Radio thật ẩn sau nhãn nên bấm vào nhãn như người dùng
  for (const g of await page.getByRole("radiogroup", { name: /^[1-4]\. / }).all()) await g.getByText("Đạt", { exact: true }).click();
  await page.getByRole("radiogroup", { name: /^6\. / }).getByText("4", { exact: true }).click();
  await page.getByLabel(/^5\. /).fill("2");
  await page.getByLabel(/^7\. /).fill("Ca trực ổn định");
}

test("chỉ huy: nhắc quá hạn → nộp kèm chuyển tồn đọng → quản lý duyệt → tuần sau việc vẫn còn, tồn 2 tuần", async ({ page, request }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m");
  const todo = page.getByTestId("viec-can-lam-item").first();
  await expect(todo).toContainText("Quá hạn từ 12:00 07/12/2026");
  await todo.getByRole("link").click();
  await expect(page).toHaveURL(/\/m\/bao-cao-tuan\/2026-11-30$/);

  await page.getByRole("button", { name: "Nộp báo cáo" }).click();
  await expect(page.getByText("Còn mục chưa đúng. Xem các mục báo lỗi ở trên.")).toBeVisible();
  await fillItems(page);
  const backlog = page.locator('[data-testid^="ton-dong-"]');
  await expect(backlog).toHaveCount(1);
  await backlog.getByText("Chuyển tuần sau", { exact: true }).click();
  await backlog.getByLabel("Lý do chuyển tuần").fill("Ban quản lý hẹn cấp bóng tuần tới");
  await page.getByRole("button", { name: "Nộp báo cáo" }).click();
  await expect(page).toHaveURL(/\/m\/bao-cao-tuan$/);
  await expect(page.getByRole("link", { name: /30\/11 – 06\/12\/2026/ })).toContainText("Chờ duyệt");
  await page.goto("/m");
  await expect(page.getByText("Nộp báo cáo tuần 30/11 – 06/12/2026")).toHaveCount(0);

  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan");
  await page.getByRole("link", { name: "An Phú Tower (demo)" }).click();
  await expect(page.locator("#ton-dong")).toContainText("Ban quản lý hẹn cấp bóng tuần tới");
  await page.getByRole("button", { name: "Duyệt", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.locator("#phe-duyet")).toBeVisible();

  await setClock(request, "2026-12-11T08:00:00+07:00");
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m/bao-cao-tuan/2026-12-07");
  await expect(page.locator('[data-testid^="ton-dong-"]')).toContainText("Tồn 2 tuần");
});

test("báo cáo nộp đúng hạn bị trả lại: app hiện Sửa báo cáo, nộp lại không thành nộp trễ", async ({ page, request }) => {
  const open = async (week: string) => {
    await page.goto(`/m/bao-cao-tuan/${week}`);
    await fillItems(page);
    for (const b of await page.locator('[data-testid^="ton-dong-"]').all()) {
      await b.getByText("Chuyển tuần sau", { exact: true }).click();
      await b.getByLabel("Lý do chuyển tuần").fill("Ban quản lý hẹn cấp bóng tuần tới");
    }
    await page.getByRole("button", { name: "Nộp báo cáo" }).click();
    await expect(page).toHaveURL(/\/m\/bao-cao-tuan$/);
  };
  await setClock(request, "2026-12-13T20:00:00+07:00");
  await loginAs(page, IDS.users.commanderS1);
  await open("2026-12-07");
  await setClock(request, "2026-12-15T09:00:00+07:00");
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan?tuan=2026-12-07");
  await page.getByRole("link", { name: "An Phú Tower (demo)" }).click();
  await page.getByRole("button", { name: "Trả lại", exact: true }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Ghi rõ ca thiếu người");
  await page.getByRole("dialog").getByRole("button", { name: "Trả lại" }).click();
  await expect(page.getByRole("note")).toContainText("Ghi rõ ca thiếu người");
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m");
  await expect(page.getByTestId("viec-can-lam-item").filter({ hasText: "Sửa báo cáo tuần 07/12" })).toContainText("Quản lý trả lại: Ghi rõ ca thiếu người");
  // Tuần 30/11 bỏ lỡ từ hai tuần trước vẫn còn trong Việc cần làm
  await expect(page.getByTestId("viec-can-lam-item").filter({ hasText: "Nộp báo cáo tuần 30/11" })).toBeVisible();
  await open("2026-12-07");
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan?tuan=2026-12-07");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Chờ duyệt");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).not.toContainText("nộp trễ");
});

test("lưu nháp giữ nội dung; bảo vệ không vào được báo cáo tuần", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m/bao-cao-tuan/2026-11-30");
  await page.getByLabel(/^7\. /).fill("Đang viết dở");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText("Đã lưu nháp")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/^7\. /)).toHaveValue("Đang viết dở");
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/bao-cao-tuan");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
