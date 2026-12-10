import { expect, test } from "@playwright/test";
import { PROFILE_GROUPS } from "@/lib/data/profiles";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.addInitScript(() => { window.print = () => { (window as unknown as { __printed: number }).__printed = ((window as unknown as { __printed?: number }).__printed ?? 0) + 1; }; });
});

test("chọn 3 người → xem trước đủ 7 nhóm mỗi người → ghi nhận → lịch sử xuất trên hồ sơ", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su");
  const rows = page.getByRole("row");
  for (const i of [1, 2, 3]) await rows.nth(i).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Xuất lý lịch (3)" }).click();
  await expect(page).toHaveURL(/\/nhan-su\/ly-lich\?ids=/);
  expect(new URL(page.url()).searchParams.get("ids")!.split(",")).toHaveLength(3);

  const sheets = page.getByRole("article");
  await expect(sheets).toHaveCount(3);
  for (const i of [0, 1, 2]) {
    await expect(sheets.nth(i).getByRole("heading", { level: 3 })).toHaveText([...PROFILE_GROUPS.map((g) => g.label), "Xác nhận của Công ty"]);
  }

  await page.getByRole("button", { name: "Ghi nhận và in" }).click();
  await expect(page.getByText("Chọn khách hàng nhận lý lịch")).toBeVisible();
  await page.getByLabel("Khách hàng nhận").selectOption({ label: "An Phú Land (demo)" });
  await page.getByLabel("Dự án").selectOption({ label: "Bảo vệ tòa nhà An Phú 2026" });
  await page.getByRole("checkbox", { name: "Kỷ luật" }).uncheck();
  await expect(sheets.first().getByRole("heading", { name: "Kỷ luật" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ghi nhận và in" }).click();
  await expect(page.getByText("Đã ghi nhận xuất lý lịch cho An Phú Land (demo)")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __printed?: number }).__printed)).toBe(1);

  const firstId = new URL(page.url()).searchParams.get("ids")!.split(",")[0]!;
  await page.goto(`/nhan-su/${firstId}?tab=ho-so-tuan-thu`);
  const history = page.locator("#lich-su-xuat");
  await expect(history.getByText("An Phú Land (demo)")).toBeVisible();
  await expect(history.getByText("Phòng Nhân sự")).toBeVisible();
});

test("chứng chỉ NVBV và khen thưởng vừa thêm xuất hiện trên phiếu", async ({ page }) => {
  const nv = seedNow().employees.find((e) => e.code === "NV0036")!; // nhân viên văn phòng, chưa có chứng chỉ NVBV
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${nv.id}?tab=dao-tao`);
  await page.locator("#chung-chi-nvbv").getByRole("button", { name: "Thêm chứng chỉ NVBV" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Số hiệu/).fill("NVBV-77777");
  await dlg.getByLabel(/^Nơi cấp/).fill("Phòng PC06");
  await dlg.getByLabel(/^Ngày cấp/).fill("2026-11-01");
  await dlg.getByLabel(/^Ngày hết hạn/).fill("2031-11-01");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#chung-chi-nvbv").getByText("NVBV-77777")).toBeVisible();

  await page.getByRole("tab", { name: "Khen thưởng & kỷ luật" }).click();
  await page.locator("#khen-thuong").getByRole("button", { name: "Thêm khen thưởng" }).click();
  await dlg.getByLabel(/^Ngày/).first().fill("2026-12-01");
  await dlg.getByLabel(/^Hình thức/).fill("Giấy khen");
  await dlg.getByLabel(/^Nội dung khen thưởng/).fill("Hoàn thành xuất sắc đợt kiểm tra PCCC");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#khen-thuong").getByText("Hoàn thành xuất sắc đợt kiểm tra PCCC")).toBeVisible();

  await page.goto(`/nhan-su/ly-lich?ids=${nv.id}`);
  const sheet = page.getByRole("article");
  await expect(sheet.getByText("NVBV-77777")).toBeVisible();
  await expect(sheet.getByText("Hoàn thành xuất sắc đợt kiểm tra PCCC")).toBeVisible();
});

test("không chọn ai thì trang hiện danh sách để chọn", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/ly-lich");
  await expect(page.getByText("Chọn nhân viên trong bảng rồi bấm Xuất lý lịch.")).toBeVisible();
  await expect(page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại")).toBeVisible();
});
