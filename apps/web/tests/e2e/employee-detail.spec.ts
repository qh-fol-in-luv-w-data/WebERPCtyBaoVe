import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));
const idOf = (code: string) => seedNow().employees.find((e) => e.code === code)!.id;

test("tab mặc định là Công tác, đúng thứ tự 6 tab với nhân sự; cột Hoạt động hiện ở desktop", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0002")}`);
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveText(["Công tác", "Cá nhân", "Đào tạo & chứng chỉ", "Khen thưởng & kỷ luật", "Hợp đồng & lương", "Hồ sơ & tuân thủ"]);
  await expect(page.getByRole("tab", { name: "Công tác" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("complementary", { name: "Hoạt động" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Quá trình công tác" })).toBeVisible();
  await expect(page.getByText(/sắp hết hạn/i).first()).toBeVisible();
});

test("ở 390px có tab Hoạt động và không cuộn ngang", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0002")}`);
  await expect(page.getByRole("tab", { name: "Hoạt động" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("chỉ huy không có tab Hợp đồng & lương trong DOM; gõ URL tab đó bị chặn", async ({ page }) => {
  const id = idOf("NV0002");
  await loginAs(page, IDS.users.commanderS1);
  await page.goto(`/nhan-su/${id}`);
  await expect(page.getByRole("tab", { name: "Công tác" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Hợp đồng & lương" })).toHaveCount(0);
  expect(await page.content()).not.toContain("Hợp đồng lao động");
  await page.goto(`/nhan-su/${id}?tab=hop-dong-luong`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("tab Hợp đồng & lương: kế toán chỉ thấy đơn giá, nhân sự chỉ thấy HĐ lao động", async ({ page }) => {
  const url = `/nhan-su/${idOf("NV0002")}?tab=hop-dong-luong`;
  await loginAs(page, IDS.users.accountant);
  await page.goto(url);
  await expect(page.locator("#don-gia")).toBeVisible();
  await expect(page.locator("#hdld")).toHaveCount(0);
  await loginAs(page, IDS.users.hr);
  await page.goto(url);
  await expect(page.locator("#hdld")).toBeVisible();
  await expect(page.locator("#don-gia")).toHaveCount(0);
});

test("khóa đào tạo nội bộ chỉ đọc, có liên kết về module Đào tạo", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0002")}?tab=dao-tao`);
  const section = page.locator("#khoa-dao-tao");
  await expect(section.getByRole("heading", { name: "Khóa đào tạo nội bộ" })).toBeVisible();
  await expect(section.getByRole("button", { name: /Sửa/ })).toHaveCount(0);
  await expect(section.locator("input, select, textarea")).toHaveCount(0);
  await expect(section.getByRole("link", { name: "Xem ở module Đào tạo" })).toHaveAttribute("href", "/dao-tao");
});

test("sửa nơi ở: rời trang chưa lưu thì cảnh báo; lưu thì cập nhật và ghi audit trước/sau", async ({ page }) => {
  const id = idOf("NV0006");
  const before = seedNow().employees.find((e) => e.id === id)!.currentAddress;
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${id}?tab=ca-nhan`);
  const section = page.locator("#lien-he");
  await section.getByRole("button", { name: /Sửa/ }).click();
  await section.getByLabel(/Nơi ở hiện tại/).fill("12 Trần Duy Hưng, Hà Nội");

  let warned = "";
  page.once("dialog", async (d) => { warned = d.message(); await d.dismiss(); });
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Hồ sơ nhân sự" }).click();
  expect(warned).toContain("thay đổi chưa lưu");
  await expect(page).toHaveURL(new RegExp(`/nhan-su/${id}`));

  await section.getByRole("button", { name: "Lưu liên hệ và địa chỉ" }).click();
  await expect(section.getByText("12 Trần Duy Hưng, Hà Nội")).toBeVisible();
  await page.reload();
  await expect(page.locator("#lien-he").getByText("12 Trần Duy Hưng, Hà Nội")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText(`Sửa Liên hệ và địa chỉ: Nơi ở hiện tại "${before}" → "12 Trần Duy Hưng, Hà Nội"`)).toBeVisible();
});
