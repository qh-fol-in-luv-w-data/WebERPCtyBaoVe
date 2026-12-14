import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("đơn giá giữa kỳ → tính lương → phiếu 2 dòng → CSV có BOM và đúng cột", async ({ page }) => {
  await loginAs(page, IDS.users.accountant);
  // Đơn giá riêng mới cho NV0005 từ 05/12: công 01, 03/12 theo chức danh, 06, 08/12 theo đơn giá mới
  await page.goto("/luong/cau-hinh");
  await page.getByRole("button", { name: "Thêm đơn giá" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Áp cho").selectOption("employee");
  await sheet.getByLabel("Nhân viên").selectOption("e-0005");
  await sheet.getByLabel("Đơn giá (đồng/giờ)").fill("35000");
  await sheet.getByLabel("Từ ngày").fill("05/12/2026");
  await sheet.getByRole("button", { name: "Lưu đơn giá" }).click();
  await expect(page.getByText("Đã thêm đơn giá")).toBeVisible();

  // Bảng phân trang 20 dòng: tìm theo mã để mọi bản của NV0005 nằm trên một trang
  await page.goto("/cham-cong?tu=2026-12-01&den=2026-12-10&q=NV0005");
  for (const day of ["01", "03", "06", "08"]) await page.getByRole("row", { name: new RegExp(`NV0005.*${day}/12/2026`) }).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt lương" }).click();
  await expect(page.getByRole("row", { name: /NV0005.*08\/12\/2026/ })).toContainText("Đã duyệt lương");

  await page.goto("/luong/2026-12");
  await page.getByRole("button", { name: "Tính lương" }).click();
  await expect(page.getByText(/Đã tính \d+ phiếu lương/)).toBeVisible();
  await page.getByRole("link", { name: /Nguyễn Quang Hải/ }).click();
  const income = page.getByTestId("phieu-thu-nhap");
  await expect(income.getByText(/Lương giờ công/)).toHaveCount(2);
  await expect(income).toContainText("28.000");
  await expect(income).toContainText("35.000");

  await page.goto("/luong/2026-12");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Xuất CSV" }).click();
  const file = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of file) chunks.push(c as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.slice(1).split("\r\n")[0]).toBe("STT,Mã NV,Họ tên,Chức danh,Giờ thường,Giờ đêm,Giờ làm thêm,Giờ lễ,Lương giờ công,Phụ cấp,Tổng thu nhập,Khấu trừ,Thực lĩnh");
  await page.goto("/luong/2026-12?tab=nhat-ky");
  await expect(page.getByRole("table")).toContainText("Xuất bảng lương 2026-12");
});

test("kỳ đã khóa: chấm công không sửa được, phiếu trên app khớp web", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/cham-cong?tu=2026-11-03&den=2026-11-03");
  await page.getByRole("row", { name: /NV0002/ }).first().click();
  await expect(page.getByRole("dialog")).toContainText("Ngày này thuộc kỳ lương đã khóa");
  await expect(page.getByRole("dialog").getByRole("button", { name: "Sửa giờ" })).toHaveCount(0);

  await loginAs(page, IDS.users.accountant);
  await page.goto("/luong/phieu/ps-2026-11-NV0002");
  const web = await page.getByTestId("thuc-linh").innerText();
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/phieu-luong");
  await page.getByRole("link", { name: /Tháng 11\/2026/ }).click();
  await expect(page.getByTestId("thuc-linh")).toHaveText(web);
  await page.goto("/luong/phieu/ps-2026-11-NV0002");
  await expect(page).toHaveURL(/khong-co-quyen/);
});

test("quản lý chi nhánh không vào được Lương", async ({ page, request }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/luong");
  await expect(page).toHaveURL(/khong-co-quyen/);
  const res = await request.get("/api/xuat/bang-luong?ky=2026-11");
  expect(res.status()).toBe(401);
});
