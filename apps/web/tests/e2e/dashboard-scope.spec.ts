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

// Review cuối I5 (Ruling 30): bộ chọn khoảng thời gian trên URL và panel theo quyền
test("bộ chọn khoảng thời gian: đổi sang 7 ngày → URL ?khoang=7-ngay, tiêu đề biểu đồ đổi, giữ khi tải lại", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  const select = page.getByLabel("Khoảng thời gian");
  await expect(select).toHaveValue("hom-qua");
  await select.selectOption("7-ngay");
  await expect(page).toHaveURL(/khoang=7-ngay/);
  await expect(page.getByRole("heading", { name: "Tuân thủ tuần tra 7 ngày qua theo mục tiêu" })).toBeVisible();
  await expect(page.getByText("03/12/2026 – 09/12/2026", { exact: false })).toBeVisible();
  // Vòng N1: khoảng thiếu ngày có số liệu thì ghi rõ (seed chỉ có số liệu từ hôm qua)
  await expect(page.getByText("03/12/2026 – 09/12/2026 · Có số liệu 1/7 ngày")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Khoảng thời gian")).toHaveValue("7-ngay");
  await page.goto("/tong-quan?khoang=rac");
  await expect(page.getByRole("heading", { name: "Tuân thủ tuần tra hôm qua theo mục tiêu" })).toBeVisible();
});

test("nhân sự (không có patrol.read, report.read): không có panel tuần tra/ngoại lệ/báo cáo; có KPI chứng chỉ; mọi link KPI mở được", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/tong-quan");
  await expect(page.getByTestId("kpi-certs")).toBeVisible();
  for (const id of ["compliance", "missed", "incidents", "pending-reports"]) await expect(page.getByTestId(`kpi-${id}`)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Tuân thủ tuần tra/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ngoại lệ hôm nay" })).toHaveCount(0);
  await page.getByTestId("kpi-certs").getByRole("link").click();
  await expect(page).toHaveURL(/\/nhan-su\?/);
});
