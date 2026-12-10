import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

async function themCongPhuVaLich(page: Page) {
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await page.getByRole("button", { name: "Thêm điểm tuần tra" }).click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Tên điểm/).fill("Cổng phụ");
  await dlg.getByLabel(/^Hướng dẫn tại điểm/).fill("Kiểm tra khóa cổng phụ, chụp toàn cảnh.");
  await dlg.getByRole("button", { name: "Lưu điểm tuần tra" }).click();
  await expect(page.locator("#diem-tuan-tra").getByText("S01-P5")).toBeVisible();

  await page.getByRole("button", { name: "Thêm lịch tuần tra" }).click();
  dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Điểm tuần tra/).selectOption({ label: "S01-P5 – Cổng phụ" });
  await dlg.getByRole("button", { name: "Mọi ngày" }).click();
  await dlg.getByLabel(/^Giờ bắt đầu/).fill("22:00");
  await dlg.getByLabel(/^Giờ kết thúc/).fill("06:00");
  await dlg.getByLabel(/^Chu kỳ/).fill("60");
  await dlg.getByLabel(/^Ân hạn/).fill("10");
  await dlg.getByLabel(/^Checklist/).selectOption({ label: "Checklist tuần tra cơ bản" });
  await expect(dlg.getByTestId("xem-truoc-o")).toHaveText("Ngày mai (11/12/2026) sinh 8 ô, từ 22:00 đến 06:00 hôm sau.");
  await dlg.getByRole("button", { name: "Lưu lịch tuần tra" }).click();
  await expect(page.locator("#lich-tuan-tra").getByRole("row", { name: /Cổng phụ/ }).getByText("22:00–06:00")).toBeVisible();
}

test("thêm điểm Cổng phụ + lịch 22:00–06:00 mỗi 60 phút, ân hạn 10 → lưới ngày mai có đúng 8 ô cho điểm mới", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await expect(page.getByRole("tab")).toHaveText(["Tổng quan", "Tuần tra", "Nhân sự", "Báo cáo"]); // tab Hoạt động ẩn ở xl, thay bằng aside
  await themCongPhuVaLich(page);
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText(/Thêm lịch tuần tra S01-P5/)).toBeVisible();
});

// Mỗi test bắt đầu bằng resetData nên phải tự cấu hình điểm + lịch trước khi kiểm lưới.
test("lưới tuần tra ngày mai có đúng 8 ô cho điểm Cổng phụ vừa cấu hình", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await themCongPhuVaLich(page);
  await page.goto(`/tuan-tra?ngay=2026-12-11&muc-tieu=${IDS.sites.s1}`);
  const row = page.locator("tr", { has: page.getByRole("rowheader", { name: /Cổng phụ/ }) });
  await expect(row.locator("[data-slot-id]")).toHaveCount(8);
  await expect(row.locator('[data-status="upcoming"]')).toHaveCount(8);
});

test("lịch sai chu kỳ báo lỗi tại trường", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await page.getByRole("button", { name: "Thêm lịch tuần tra" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Chu kỳ/).fill("5");
  await dlg.getByRole("button", { name: "Lưu lịch tuần tra" }).click();
  await expect(dlg.getByText("Chu kỳ từ 15 đến 240 phút")).toBeVisible();
  await expect(dlg.getByText("Chọn ít nhất một ngày")).toBeVisible();
});

test("chỉ huy xem được mục tiêu mình nhưng không có nút cấu hình; mục tiêu khác bị chặn", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await expect(page.getByRole("heading", { name: "Điểm tuần tra" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm điểm tuần tra" })).toHaveCount(0);
  await page.goto(`/muc-tieu/${IDS.sites.s4}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
