import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("quản lý thêm khách hàng → mục tiêu → người liên hệ → dự án; dữ liệu còn sau khi tải lại", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khach-hang");
  await page.getByRole("button", { name: "Thêm khách hàng" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên khách hàng").fill("Công ty Sao Mai (demo)");
  await dialog.getByLabel("Mã số thuế").fill("0100000001");
  await dialog.getByLabel("Địa chỉ").fill("Ba Đình, Hà Nội");
  await dialog.getByRole("button", { name: "Thêm khách hàng" }).click();
  await expect(dialog.getByText("Mã số thuế đã có ở KH01")).toBeVisible();
  await dialog.getByLabel("Mã số thuế").fill("0107654321");
  await dialog.getByRole("button", { name: "Thêm khách hàng" }).click();
  await page.getByRole("link", { name: "Công ty Sao Mai (demo)" }).click();

  await page.getByRole("tab", { name: "Dự án", exact: true }).click();
  await page.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(dialog).toContainText("Thêm mục tiêu mới ở tab Mục tiêu trước.");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Mục tiêu", exact: true }).click();
  await page.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await dialog.getByLabel("Tên mục tiêu").fill("Sao Mai Building (demo)");
  await dialog.getByLabel("Địa chỉ").fill("Ba Đình, Hà Nội");
  await dialog.getByLabel("Vĩ độ").fill("21.03");
  await dialog.getByLabel("Kinh độ").fill("105.83");
  await dialog.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await expect(page.getByRole("row", { name: /Sao Mai Building/ })).toContainText("S06");

  await page.getByRole("tab", { name: "Người liên hệ" }).click();
  await page.getByRole("button", { name: "Thêm người liên hệ" }).click();
  await dialog.getByLabel("Họ tên").fill("Đỗ Thị Mai");
  await dialog.getByLabel("Chức vụ").fill("Trưởng phòng hành chính");
  await dialog.getByLabel("Email").fill("mai.do@example.com");
  await dialog.getByLabel("Điện thoại").fill("0910000009");
  await dialog.getByRole("button", { name: "Thêm", exact: true }).click();
  const flag = page.getByRole("checkbox", { name: "Đỗ Thị Mai nhận khảo sát" });
  await expect(flag).not.toBeChecked();
  await flag.click();
  await expect(page.getByText("Đã bật: Đỗ Thị Mai nhận khảo sát")).toBeVisible();
  await page.reload();
  await expect(flag).toBeChecked();

  await page.getByRole("tab", { name: "Dự án", exact: true }).click();
  await page.getByRole("button", { name: "Tạo dự án" }).click();
  await dialog.getByLabel("Tên dự án").fill("Bảo vệ tòa nhà Sao Mai");
  await dialog.getByLabel("Loại dịch vụ").fill("Tòa nhà");
  await dialog.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(dialog.getByText("Chọn ít nhất 1 mục tiêu")).toBeVisible();
  await dialog.getByRole("checkbox", { name: /Sao Mai Building/ }).check();
  await dialog.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bảo vệ tòa nhà Sao Mai" })).toBeVisible();
  await page.goto("/muc-tieu/du-an");
  await expect(page.getByRole("row", { name: /DA04/ })).toContainText("Đang chạy");
});

test("kết thúc dự án: trạng thái đổi ở hồ sơ khách hàng; chỉ huy và nhân sự chỉ xem", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/du-an/${IDS.projects.p1}`);
  await page.getByRole("button", { name: "Kết thúc dự án" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Kết thúc dự án" }).click();
  await expect(page.locator("#noi-dung").locator('[data-slot="status-chip"]').first()).toContainText("Đã kết thúc");
  await page.locator("#thong-tin").getByRole("link", { name: "An Phú Land (demo)" }).click();
  await page.getByRole("tab", { name: "Dự án", exact: true }).click();
  await expect(page.getByRole("row", { name: /DA01/ })).toContainText("01/01/2026 – 10/12/2026");
  await page.getByRole("tab", { name: "Khảo sát & phản hồi" }).click();
  await expect(page.getByRole("row", { name: /2026-11/ })).toContainText("Không đạt");

  await loginAs(page, IDS.users.hr);
  await page.goto("/khach-hang/c-01");
  await expect(page.getByRole("heading", { level: 1, name: "An Phú Land (demo)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sửa" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Khảo sát & phản hồi" })).toHaveCount(0);
});

test("tab Báo cáo của mục tiêu có báo cáo tuần và sự cố", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/${IDS.sites.s2}?tab=bao-cao`);
  await expect(page.locator("#bao-cao-tuan").getByRole("link", { name: "Mở báo cáo" })).toHaveCount(2);
  await expect(page.locator("#su-co")).toBeVisible();
});

test("chỉ huy xem khách hàng của mình nhưng không thấy nhật ký hoạt động", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/khach-hang/c-01");
  await expect(page.getByRole("heading", { level: 1, name: "An Phú Land (demo)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hoạt động" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Hoạt động" })).toHaveCount(0);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khach-hang/c-01");
  await expect(page.getByRole("heading", { name: "Hoạt động" })).toBeVisible();
});
