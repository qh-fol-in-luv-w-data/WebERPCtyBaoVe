import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("đổi phạm vi Toàn công ty → Chi nhánh HCM: KPI, danh sách, lưới đổi theo và giữ khi tải lại", async ({ page }) => {
  const db = seedNow();
  const hcmSiteIds = new Set(db.sites.filter((s) => s.branchId === IDS.branches.hcm).map((s) => s.id));
  const hcmEmployees = db.employees.filter((e) => e.branchId === IDS.branches.hcm).length;
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("4");

  await page.getByRole("combobox", { name: "Phạm vi dữ liệu" }).click();
  await page.getByRole("option", { name: "Chi nhánh TP. Hồ Chí Minh" }).click();
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("2");
  await page.reload();
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("2");

  await page.goto("/nhan-su");
  await expect(page.getByText(`${hcmEmployees} kết quả`)).toBeVisible();
  await page.goto("/tuan-tra");
  await expect(page.getByRole("table")).toHaveCount(hcmSiteIds.size);
});

test("chỉ huy chỉ thấy số liệu mục tiêu mình", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tong-quan");
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("0");
  await expect(page.getByRole("img", { name: /Tuân thủ tuần tra hôm qua theo mục tiêu/ })).toBeVisible();
  await expect(page.getByRole("table", { name: "Tuân thủ theo mục tiêu" }).getByRole("row")).toHaveCount(2);
});
