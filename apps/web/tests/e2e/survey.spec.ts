import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("tạo lịch → lời mời trong hộp thư → khách trả lời Không đạt → quản lý báo xong → quản trị xác nhận", async ({ page, browser }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/khao-sat/lich");
  await page.getByRole("button", { name: "Tạo lịch gửi" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên lịch gửi").fill("Khảo sát Hòa Bình");
  await dialog.getByLabel("Ngày gửi trong tháng").fill("10");
  await dialog.getByLabel("Phạm vi").selectOption("customer");
  await dialog.getByRole("button", { name: "Lưu lịch gửi" }).click();
  await expect(dialog.locator("#customerId-loi")).toHaveText("Chọn khách hàng");
  await dialog.getByLabel("Khách hàng").selectOption({ label: "Hòa Bình Mart (demo)" });
  await dialog.getByRole("button", { name: "Lưu lịch gửi" }).click();
  await expect(page.getByText("Đã tạo lịch và gửi 1 khảo sát")).toBeVisible();

  await page.goto("/khao-sat/lan-gui");
  await page.getByRole("row", { name: /Hòa Bình.*Chờ trả lời/ }).getByRole("button", { name: /Xem thư/ }).click();
  const href = await page.getByTestId("thu-di").getByRole("link", { name: "Mở link trong thư" }).getAttribute("href");

  // Khách mở link ở trình duyệt khác, không đăng nhập
  const guest = await browser.newContext();
  const survey = await guest.newPage();
  await survey.goto(href!);
  await expect(survey.getByRole("heading", { level: 1, name: "Đánh giá dịch vụ bảo vệ" })).toBeVisible();
  for (const g of await survey.getByRole("radiogroup").all()) {
    const label = (await g.getAttribute("aria-label"))!;
    await g.getByText(label === "Mức hài lòng chung" ? "3" : label.startsWith("Quân số") && label.includes("Cầu Giấy") ? "Không đạt" : "Đạt", { exact: true }).click();
  }
  await survey.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(survey.getByText("Nêu vấn đề chưa đạt (ít nhất 5 ký tự)")).toBeVisible();
  await survey.getByLabel(/Vấn đề chưa đạt tại Hòa Bình Mart Cầu Giấy/).fill("Đổi ca trễ 20 phút, cửa kho không người trực");
  await survey.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(survey.getByText(/Đã nhận đánh giá của Quý khách/)).toBeVisible();
  await survey.reload();
  await expect(survey.getByRole("heading", { level: 1, name: "Cảm ơn Quý khách" })).toBeVisible();
  await expect(survey.getByText("Đổi ca trễ 20 phút")).toHaveCount(0);
  await guest.close();

  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khao-sat");
  const row = page.getByRole("row", { name: /Hòa Bình.*Không đạt/ });
  await expect(row).toContainText("1 câu");
  const site = page.locator("#theo-muc-tieu").getByRole("row", { name: /Hòa Bình Mart Cầu Giấy/ });
  await expect(site.getByRole("cell")).toHaveText([/Cầu Giấy/, "Chi nhánh Hà Nội", "3", "1", "1", /Lê Thu Hà/]);
  await row.getByRole("link").click();
  const work = page.locator("#viec");
  await expect(work).toContainText("Khắc phục: Quân số và giờ trực đúng thỏa thuận");
  await expect(work).toContainText("Đổi ca trễ 20 phút, cửa kho không người trực");
  await work.getByRole("button", { name: /^Bắt đầu/ }).click();
  await expect(work).toContainText("Đang xử lý");
  await expect(work.getByRole("button", { name: /^Hủy việc/ })).toHaveCount(0); // người được giao không tự hủy
  // Báo xong chưa phải là đóng: chờ người khác có quyền quản lý việc xác nhận (Q4)
  await work.getByRole("button", { name: /^Báo xong/ }).click();
  await page.getByRole("dialog").getByLabel("Kết quả xử lý").fill("Đã bố trí người thay ca sớm 15 phút");
  await page.getByRole("dialog").getByRole("button", { name: "Báo xong" }).click();
  await expect(work).toContainText("Chờ xác nhận");
  await expect(work.getByRole("button", { name: /^(Xác nhận|Trả lại|Hủy việc)/ })).toHaveCount(0);
  const url = page.url();
  await page.goto("/khao-sat");
  await expect(site.getByRole("cell").nth(4)).toHaveText("1"); // vẫn là việc đang mở

  await loginAs(page, IDS.users.admin);
  await page.goto(url);
  await work.getByRole("button", { name: /^Trả lại/ }).click();
  await page.getByRole("dialog").getByLabel("Lý do trả lại").fill("Bổ sung bảng phân ca");
  await page.getByRole("dialog").getByRole("button", { name: "Trả lại" }).click();
  await expect(work).toContainText("Quản lý trả lại: Bổ sung bảng phân ca");
  await work.getByRole("button", { name: /^Báo xong/ }).click();
  await page.getByRole("dialog").getByLabel("Kết quả xử lý").fill("Đã gửi bảng phân ca tháng 12");
  await page.getByRole("dialog").getByRole("button", { name: "Báo xong" }).click();
  await work.getByRole("button", { name: /^Xác nhận/ }).click();
  await expect(work.locator('[data-slot="status-chip"]', { hasText: "Xong" })).toBeVisible();
});

test("link thu hồi, đã trả lời và sai", async ({ page }) => {
  await page.goto(`/s/${DEMO_TOKENS.surveyAnswered}`);
  await expect(page.getByText(/Khảo sát đã được trả lời lúc/)).toBeVisible();
  await expect(page.getByText("Duy trì như hiện tại.")).toHaveCount(0);
  expect((await page.goto("/s/khong-phai-link-dung-1234"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Link không còn hiệu lực" })).toBeVisible();
  await loginAs(page, IDS.users.admin);
  await page.goto("/khao-sat/lan-gui");
  await page.getByRole("button", { name: /Thu hồi link của Trần Minh Khôi/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi" }).click();
  await expect(page.getByText("Đã thu hồi link khảo sát")).toBeVisible();
  expect((await page.goto(`/s/${DEMO_TOKENS.surveyOpen}`))!.status()).toBe(404);
});

test("sửa mẫu tạo phiên bản 2; quản lý không vào được mẫu và lịch", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto(`/khao-sat/mau/${DOT2.surveyTemplate}`);
  await page.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await page.getByLabel(/^Câu 6/).fill("Bàn giao ca đầy đủ");
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  await expect(page.getByText(/^Phiên bản 2\./)).toBeVisible();
  await expect(page.getByTestId("cau-hoi-mau")).toHaveCount(6);
  await page.goto("/khao-sat/mau");
  await expect(page.getByRole("row", { name: /Phiên bản cũ/ })).toHaveCount(1);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khao-sat/lich");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
