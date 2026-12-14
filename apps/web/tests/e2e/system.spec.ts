import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const U = IDS.users;
const db = seedNow();
test.beforeEach(async ({ request }) => { await resetData(request); });

test("phân quyền: admin đổi kế toán thành nhân sự, quyền mới có ở lần tải kế tiếp; ma trận chỉ đọc", async ({ page, browser }) => {
  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.accountant}`);
  await page.getByRole("button", { name: "Sửa" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Vai trò").selectOption({ label: "Nhân sự" });
  await expect(sheet.getByLabel("Phạm vi")).toHaveValue("company");
  await sheet.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText(/Đã lưu tài khoản/)).toBeVisible();

  const other = await browser.newPage();
  await loginAs(other, U.accountant);
  await other.goto("/nhan-su");
  await expect(other).toHaveURL(/\/nhan-su$/);

  await page.getByRole("link", { name: "← Danh sách người dùng" }).click();
  await page.getByRole("navigation", { name: "Người dùng và phân quyền" }).getByRole("link", { name: "Vai trò" }).click();
  const matrix = page.getByTestId("ma-tran-quyen");
  await expect(matrix.getByRole("img", { name: "Có" }).first()).toBeVisible();
  await expect(page.getByText("Quyền cố định trong bản demo.")).toBeVisible();
  await expect(matrix.getByRole("checkbox")).toHaveCount(0);
});

test("khóa tài khoản: bảo vệ bị đưa về đăng nhập; admin không tự khóa mình", async ({ page, browser }) => {
  const guard = await browser.newPage();
  await loginAs(guard, U.guardS1);
  await guard.goto("/m");

  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.guardS1}`);
  await page.getByRole("button", { name: "Khóa tài khoản" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Khóa" }).click();
  await expect(page.getByText(/Đã khóa/).first()).toBeVisible();

  await guard.reload();
  await expect(guard).toHaveURL(/\/dang-nhap/);

  await page.goto(`/he-thong/nguoi-dung/${U.admin}`);
  await expect(page.getByRole("button", { name: "Khóa tài khoản" })).toBeDisabled();
  await expect(page.getByText("Không tự khóa tài khoản của mình.")).toBeVisible();
});

test("phân quyền: đổi quanly.hn sang chi nhánh HCM → đăng nhập lại chỉ thấy mục tiêu HCM; audit ghi trước/sau", async ({ page }) => {
  const hcm = db.sites.filter((s) => s.branchId === IDS.branches.hcm).map((s) => s.name), hn = db.sites.filter((s) => s.branchId === IDS.branches.hn).map((s) => s.name);
  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.managerHn}`);
  await page.getByRole("button", { name: "Sửa" }).click();
  await page.getByRole("dialog").getByLabel("Phạm vi").selectOption({ label: "Chi nhánh TP. Hồ Chí Minh" });
  await page.getByRole("dialog").getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText(/Đã lưu tài khoản/)).toBeVisible();

  await page.goto("/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("quanly.hn");
  await page.getByLabel("Mật khẩu").fill("Quanly@2026");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
  for (const path of ["/muc-tieu", "/phan-ca"]) {
    await page.goto(path);
    for (const name of hcm) await expect(page.getByRole("main").getByRole("link", { name }).first(), `${path} ${name}`).toBeVisible();
    for (const name of hn) await expect(page.getByRole("main").getByText(name), `${path} ${name}`).toHaveCount(0);
  }
  await page.goto(`/muc-tieu/${IDS.sites.s1}`);
  await expect(page).toHaveURL(/\/khong-co-quyen/);

  await loginAs(page, U.admin);
  await page.goto("/he-thong/audit-log?module=user");
  await page.getByRole("link", { name: "Sửa tài khoản quanly.hn" }).click();
  const changed = page.getByTestId("so-sanh").locator("[data-changed]");
  await expect(changed).toHaveCount(1);
  await expect(changed).toContainText("scope");
  await expect(changed.getByRole("cell").nth(0)).toHaveText(`branch:${IDS.branches.hn}`);
  await expect(changed.getByRole("cell").nth(1)).toHaveText(`branch:${IDS.branches.hcm}`);
});

test("khóa tài khoản: baove.s04 đăng nhập không vào được và thấy lý do", async ({ page, browser }) => {
  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.guardS4}`);
  await page.getByRole("button", { name: "Khóa tài khoản" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Khóa" }).click();
  await expect(page.getByText("Đã khóa baove.s04")).toBeVisible();

  const guard = await browser.newPage();
  await guard.goto("/dang-nhap");
  await guard.getByLabel("Tên đăng nhập").fill("baove.s04");
  await guard.getByLabel("Mật khẩu").fill("Baove@2026");
  await guard.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(guard).toHaveURL(/\/dang-nhap/);
  await expect(guard.getByText(/Tài khoản đã bị khóa/)).toBeVisible();
  await guard.goto("/m");
  await expect(guard).toHaveURL(/dang-nhap/);
  await guard.close();
});

test("audit log: lọc module lương, mở so sánh trước/sau, không có nút sửa hay xóa", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, U.accountant);
  await page.goto("/luong/2026-12");
  await page.getByRole("button", { name: "Tính lương" }).click();
  await expect(page.getByText(/Đã tính \d+ phiếu lương/)).toBeVisible();

  await loginAs(page, U.admin);
  await page.goto("/he-thong/cai-dat");
  await page.locator("#cong-ty").getByRole("button", { name: "Sửa" }).click();
  await page.getByRole("dialog").getByLabel(/Ân hạn tuần tra/).fill("15");
  await page.getByRole("dialog").getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Đã lưu thông tin công ty")).toBeVisible();

  await page.goto("/he-thong/audit-log?module=settings");
  await page.getByRole("link", { name: "Sửa thông tin công ty" }).first().click();
  const diff = page.getByTestId("so-sanh");
  await expect(diff.locator("[data-changed]")).toContainText("defaultGraceMinutes");
  await page.keyboard.press("Escape");

  await page.goto("/he-thong/audit-log");
  await page.getByLabel("Module").selectOption("payroll");
  await expect(page).toHaveURL(/module=payroll/);
  await expect(page.getByRole("row").nth(1)).toContainText("payroll.calculate");
  await expect(page.getByRole("row", { name: /settings\./ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Xóa|Sửa/ })).toHaveCount(0);

  await loginAs(page, U.accountant);
  await page.goto("/he-thong/audit-log");
  await expect(page).toHaveURL(/\/khong-co-quyen/);
});

test("cài đặt: đổi tên công ty hiện ngay trên trang báo cáo khách; ân hạn mặc định điền sẵn ở lịch tuần tra", async ({ page }) => {
  await loginAs(page, U.admin);
  await page.goto("/he-thong/cai-dat");
  await page.locator("#cong-ty").getByRole("button", { name: "Sửa" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên công ty").fill("Công ty Bảo vệ Demo Mới");
  await dialog.getByLabel(/Ân hạn tuần tra/).fill("12");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Đã lưu thông tin công ty")).toBeVisible();

  await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  await expect(page.getByText("Công ty Bảo vệ Demo Mới").first()).toBeVisible();

  await page.goto("/luong/phieu/ps-2026-11-NV0002");
  await expect(page.getByTestId("phieu-dau-phieu")).toContainText("Công ty Bảo vệ Demo Mới");

  await page.goto("/muc-tieu/s-01?tab=tuan-tra");
  await page.getByRole("button", { name: /Thêm lịch/ }).click();
  await expect(page.getByRole("dialog").getByLabel("Ân hạn (phút)")).toHaveValue("12");

  await page.goto("/he-thong/cai-dat");
  await expect(page.getByRole("heading", { name: "Loại giấy tờ" })).toBeVisible();
  await page.locator("#ngay-le").getByRole("button", { name: "Thêm ngày lễ" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: /^Ngày/ }).fill("01/12/2026");
  await page.getByRole("dialog").getByLabel("Tên ngày lễ").fill("Ngày thử");
  await page.getByRole("dialog").getByRole("button", { name: "Thêm" }).click();
  await expect(page.getByText("Chỉ thêm ngày lễ trong tương lai")).toBeVisible();
});
