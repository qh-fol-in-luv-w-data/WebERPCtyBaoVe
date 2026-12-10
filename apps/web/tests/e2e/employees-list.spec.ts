import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("lọc chi nhánh + Đang làm, tìm tên, ẩn cột, lưu chế độ xem", async ({ page }) => {
  const db = seedNow();
  const hnActive = db.employees.filter((e) => e.branchId === IDS.branches.hn && e.status === "active");
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su");
  await expect(page.getByText(`${db.employees.length} kết quả`)).toBeVisible();

  await page.getByRole("group", { name: "Bộ lọc" }).getByRole("button", { name: /Chi nhánh/ }).click();
  await page.getByRole("option", { name: /Chi nhánh Hà Nội/ }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Bộ lọc" }).getByRole("button", { name: /Trạng thái/ }).click();
  await page.getByRole("option", { name: /Đang làm/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText(`${hnActive.length} kết quả`)).toBeVisible();

  await page.reload();
  await expect(page.getByText(`${hnActive.length} kết quả`)).toBeVisible();

  const target = hnActive[3]!;
  await page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại").fill(target.code);
  await expect(page.getByText("1 kết quả")).toBeVisible();
  await expect(page.getByRole("link", { name: target.fullName })).toBeVisible();
  await page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại").fill("");

  await page.getByRole("button", { name: "Cột hiển thị" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Số điện thoại" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("columnheader", { name: "Số điện thoại" })).toHaveCount(0);

  await page.getByRole("button", { name: "Chế độ xem" }).click();
  await page.getByRole("menuitem", { name: "Lưu chế độ xem hiện tại" }).click();
  await page.getByLabel("Tên chế độ xem").fill("HN đang làm");
  await page.getByRole("button", { name: "Lưu" }).click();

  await page.goto("/nhan-su");
  await expect(page.getByText(`${db.employees.length} kết quả`)).toBeVisible();
  await page.getByRole("button", { name: "Chế độ xem" }).click();
  await page.getByRole("menuitem", { name: "HN đang làm" }).click();
  await expect(page.getByText(`${hnActive.length} kết quả`)).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Số điện thoại" })).toHaveCount(0);
});

test("lọc chứng chỉ sắp hết hạn có NV0002", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su?f.certStatus=expiring");
  await expect(page.getByRole("cell", { name: "NV0002" })).toBeVisible();
});

test("chỉ huy chỉ thấy người của mục tiêu mình; mở hồ sơ người mục tiêu khác bị chặn", async ({ page }) => {
  const db = seedNow();
  const atS1 = db.assignments.filter((a) => a.siteId === IDS.sites.s1 && a.endDate === null);
  const atS4 = db.assignments.find((a) => a.siteId === IDS.sites.s4 && a.endDate === null)!;
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/nhan-su");
  await expect(page.getByText(`${atS1.length} kết quả`)).toBeVisible();
  await page.goto(`/nhan-su/${atS4.employeeId}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("bấm dòng mở xem nhanh, có liên kết mở hồ sơ", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su");
  await page.getByRole("cell", { name: "NV0002" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("link", { name: "Mở hồ sơ" })).toBeVisible();
  await expect(page).toHaveURL(/xem=/);
});
