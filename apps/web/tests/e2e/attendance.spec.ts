import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("chấm hộ → duyệt công (chỉ huy) → duyệt lương (kế toán) → trả lại → duyệt lại; bảng công đổi tổng giờ", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/cham-cong");
  await page.getByRole("button", { name: "Chấm hộ" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Nhân viên").selectOption("e-0005");
  await sheet.getByLabel("Ngày vào").fill("09/12/2026");
  await sheet.getByLabel("Giờ vào").fill("08:00");
  await sheet.getByLabel("Ngày ra").fill("09/12/2026");
  await sheet.getByLabel("Giờ ra").fill("16:00");
  await sheet.getByRole("button", { name: "Lưu bản chấm công" }).click();
  await expect(sheet.getByText("Ghi lý do")).toBeVisible();
  await sheet.getByLabel("Lý do chấm hộ").fill("Điện thoại hết pin");
  await sheet.getByRole("button", { name: "Lưu bản chấm công" }).click();
  await expect(page.getByText("Đã chấm hộ")).toBeVisible();

  const row = page.getByRole("row", { name: /NV0005.*09\/12\/2026/ });
  await expect(row).toContainText("Chờ duyệt công");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt công" }).click();
  await expect(row).toContainText("Chờ duyệt lương");

  await loginAs(page, IDS.users.accountant);
  await page.goto("/cham-cong?tu=2026-12-09&den=2026-12-09");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt lương" }).click();
  await expect(row).toContainText("Đã duyệt lương");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Trả lại" }).click();
  await page.getByRole("dialog").getByLabel("Chỗ cần kiểm lại").fill("Giờ ra không khớp sổ trực");
  await page.getByRole("dialog").getByRole("button", { name: "Trả lại" }).click();
  await expect(row).toContainText("Chờ duyệt công");

  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/cham-cong/bang-cong/e-0005?ky=2026-12");
  const before = await page.getByTestId("kpi-tong").innerText();
  await page.goto("/cham-cong?tu=2026-12-09&den=2026-12-09");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Từ chối" }).click();
  await page.getByRole("dialog").getByLabel("Lý do từ chối").fill("Trùng với bản trên app");
  await page.getByRole("dialog").getByRole("button", { name: "Từ chối" }).click();
  await page.goto("/cham-cong/bang-cong/e-0005?ky=2026-12");
  await expect(page.getByTestId("kpi-tong")).not.toHaveText(before);
});

test("chỉ huy không duyệt được bản chấm công của chính mình (C9); quản lý duyệt được", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/cham-cong");
  await page.getByRole("button", { name: "Chấm hộ" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Nhân viên").selectOption("e-0001");
  await sheet.getByLabel("Ngày vào").fill("09/12/2026");
  await sheet.getByLabel("Giờ vào").fill("08:00");
  await sheet.getByLabel("Ngày ra").fill("09/12/2026");
  await sheet.getByLabel("Giờ ra").fill("16:00");
  await sheet.getByLabel("Lý do chấm hộ").fill("Trực thay ca kiểm tra");
  await sheet.getByRole("button", { name: "Lưu bản chấm công" }).click();
  const row = page.getByRole("row", { name: /NV0001.*09\/12\/2026/ });
  await expect(row).toContainText("Chờ duyệt công");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt công" }).click();
  await expect(page.getByText(/Không tự duyệt công của mình/)).toBeVisible();
  await page.reload();
  await expect(row).toContainText("Chờ duyệt công");

  await loginAs(page, IDS.users.managerHn);
  await page.goto("/cham-cong");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt công" }).click();
  await expect(row).toContainText("Chờ duyệt lương");
});

test("bảo vệ không vào được trang Chấm công web", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/cham-cong");
  await expect(page).toHaveURL(/khong-co-quyen/);
});
