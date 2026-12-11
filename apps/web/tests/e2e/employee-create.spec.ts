import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

async function fillValid(page: Page) {
  await page.getByLabel(/^Họ và tên/).fill("Lương Văn Kiên");
  await page.getByLabel(/^Giới tính/).selectOption("male");
  await page.getByLabel(/^Ngày sinh/).fill("1994-07-12");
  await page.getByLabel(/^Nơi sinh/).fill("Thái Bình");
  await page.getByLabel(/^Quê quán/).fill("Thái Bình");
  await page.getByLabel(/^Dân tộc/).fill("Kinh");
  await page.locator("#idIssueDate").fill("2022-03-01");
  await page.getByLabel(/^Nơi cấp/).fill("Cục CS QLHC về TTXH");
  await page.locator("#phone").fill("0987654321");
  await page.getByLabel(/^Địa chỉ thường trú/).fill("Thái Bình");
  await page.getByLabel(/^Nơi ở hiện tại/).fill("Long Biên, Hà Nội");
  await page.locator("#emergencyName").fill("Lương Thị Mai");
  await page.locator("#emergencyRelation").fill("Vợ");
  await page.locator("#emergencyPhone").fill("0987000111");
  await page.getByLabel(/^Học vấn phổ thông/).selectOption("upper_secondary");
  await page.getByLabel(/^Chi nhánh/).selectOption(IDS.branches.hn);
  await page.getByLabel(/^Chức danh/).fill("Nhân viên bảo vệ");
  await page.getByLabel(/^Ngày vào làm/).fill("2026-12-08");
}

test("tạo hồ sơ thiếu CCCD → báo lỗi đúng trường → sửa → lưu → có trong danh sách và dòng thời gian", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/moi");
  await expect(page.getByRole("group").first()).toHaveAccessibleName("Nhận dạng");
  await fillValid(page);
  await page.getByRole("button", { name: "Tạo hồ sơ" }).click();

  const idInput = page.locator("#idNumber");
  await expect(idInput).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#idNumber-loi")).toHaveText("Số CCCD gồm 12 chữ số");
  await expect(page.getByRole("navigation", { name: "Các nhóm thông tin" }).getByRole("button", { name: "Giấy tờ tùy thân, 1 lỗi" })).toBeFocused();

  await idInput.fill("999555666777");
  await page.getByRole("button", { name: "Thêm người" }).click();
  await page.locator("#family-0-relation").fill("Bố");
  await page.locator("#family-0-fullName").fill("Lương Văn Hòa");
  await page.getByRole("button", { name: "Tạo hồ sơ" }).click();

  await expect(page).toHaveURL(/\/nhan-su\/e-\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Lương Văn Kiên" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText("Tạo hồ sơ")).toBeVisible();
  await page.getByRole("tab", { name: "Cá nhân" }).click();
  await expect(page.locator("#gia-dinh").getByText("Lương Văn Hòa")).toBeVisible();

  await page.goto("/nhan-su?q=Lương Văn Kiên");
  await expect(page.getByText("1 kết quả")).toBeVisible();
});

test("CCCD trùng với hồ sơ có sẵn bị chặn từ server", async ({ page }) => {
  const { seedNow } = await import("./seed-expect");
  const existing = seedNow().employees[0]!;
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/moi");
  await fillValid(page);
  await page.locator("#idNumber").fill(existing.idNumber);
  await page.getByRole("button", { name: "Tạo hồ sơ" }).click();
  await expect(page.locator("#idNumber-loi")).toContainText(`đã có trong hồ sơ ${existing.code}`);
});

test("chỉ huy không vào được trang tạo hồ sơ", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/nhan-su/moi");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
