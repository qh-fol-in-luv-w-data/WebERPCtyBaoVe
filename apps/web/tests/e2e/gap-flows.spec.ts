import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

const U = IDS.users;
test.beforeEach(async ({ request }) => resetData(request));

test("nhập hàng loạt nhân sự từ tệp mẫu Excel (.xlsx) → xem trước → lưu → hiện trên danh sách; chỉ huy bị chặn", async ({ page }) => {
  await loginAs(page, U.hr);
  await page.goto("/nhan-su");
  await page.getByRole("link", { name: "Nhập từ Excel" }).click();
  await expect(page).toHaveURL(/\/nhan-su\/nhap-excel$/);

  const tplRes = await page.request.get("/api/nhan-su/nhap-excel/mau");
  expect(tplRes.status()).toBe(200);
  const tplBuf = await tplRes.body();
  expect(tplBuf.subarray(0, 2).toString("ascii")).toBe("PK");

  await page.getByLabel(/Tệp dữ liệu nhân sự/).setInputFiles({
    name: "mau-nhan-su.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: tplBuf,
  });

  await expect(page.getByText(/Kiểm tra dữ liệu \(2\/2 dòng hợp lệ\)/)).toBeVisible();
  await page.getByRole("button", { name: "Nhập 2 hồ sơ hợp lệ" }).click();
  await expect(page.getByText(/Đã tạo thành công 2 hồ sơ/)).toBeVisible();
  await page.getByRole("link", { name: "Xem danh sách nhân sự" }).click();
  await expect(page.getByText("Trần Quốc Tuấn")).toBeVisible();

  await loginAs(page, U.commanderS1);
  await page.goto("/nhan-su/nhap-excel");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("xuất lý lịch trích ngang sang tệp Word (.docx)", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto("/nhan-su");
  await page.getByRole("checkbox").nth(1).click();
  await page.getByRole("button", { name: /Xuất lý lịch/ }).click();
  await expect(page).toHaveURL(/\/nhan-su\/ly-lich\?ids=/);

  await page.getByLabel("Khách hàng nhận").selectOption({ label: "An Phú Land (demo)" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Tải Word (.docx)" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ly-lich-nhan-su-\d{4}-\d{2}-\d{2}\.docx$/);
  await expect(page.getByText(/Đã xuất Word lý lịch/)).toBeVisible();
});

test("quản trị đặt lại mật khẩu tài khoản → người dùng đăng nhập bằng mật khẩu mới & tự đổi mật khẩu", async ({ page }) => {
  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.managerHn}`);
  await page.getByRole("button", { name: "Đặt lại mật khẩu" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/Mật khẩu mới/).fill("ResetPass@2026");
  await dlg.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
  await expect(page.getByText(/Đã đặt lại mật khẩu cho quanly\.hn/)).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("quanly.hn");
  await page.getByLabel("Mật khẩu").fill("ResetPass@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);

  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Đổi mật khẩu" }).click();
  const pwDlg = page.getByRole("dialog");
  await pwDlg.getByLabel(/Mật khẩu hiện tại/).fill("ResetPass@2026");
  await pwDlg.getByLabel(/^Mật khẩu mới/).fill("SelfPass@2026");
  await pwDlg.getByLabel(/Nhập lại mật khẩu mới/).fill("SelfPass@2026");
  await pwDlg.getByRole("button", { name: "Lưu mật khẩu" }).click();
  await expect(page.getByText("Đã đổi mật khẩu.")).toBeVisible();
});

test("xếp ca tự động toàn tuần trống trên /phan-ca rồi công bố được", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, U.managerHn);
  await page.goto(`/phan-ca/${IDS.sites.s1}/2026-12-21`);
  await page.getByRole("button", { name: /Xếp ca tự động/ }).click();
  await expect(page.getByText("Đã xếp tự động 14 ca")).toBeVisible();
  await page.getByRole("button", { name: "Công bố lịch" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Công bố" }).click();
  await expect(page.getByText(/Đã công bố lịch/)).toBeVisible();
});
