import { expect, test } from "@playwright/test";
import { DOT3, IDS } from "@/lib/mock/fixtures";
import { sampleDocx } from "../unit/docx-fixture";
import { loginAs, resetData } from "./helpers";

const U = IDS.users;
test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("nhân sự tải .docx cho HĐ lao động → xem Markdown → tìm không dấu; kế toán gõ URL bị chặn", async ({ page }) => {
  await loginAs(page, U.hr);
  await page.goto("/hop-dong?tab=lao-dong");
  const first = page.getByRole("row").nth(1).getByRole("link").first();
  const contractNo = (await first.textContent())!.trim();
  await first.click();
  await expect(page).toHaveURL(/\/hop-dong\/lao-dong\//);
  const url = page.url();
  await page.getByRole("button", { name: "Tải Word" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Tên văn bản").fill("Hợp đồng đã ký");
  await sheet.getByLabel(/Tệp Word/).setInputFiles({ name: "hdld-da-ky.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: sampleDocx() });
  await sheet.getByRole("button", { name: "Tải lên" }).click();
  await expect(page.getByText(/Đã tải lên và chuyển nội dung/)).toBeVisible();
  await page.getByRole("link", { name: "Hợp đồng đã ký · v1" }).click();
  await expect(page.getByLabel("Cảnh báo chuyển đổi")).toContainText("Bỏ qua 1 hình ảnh");
  const body = page.getByTestId("van-ban");
  await expect(body.getByRole("heading", { name: "HỢP ĐỒNG DỊCH VỤ BẢO VỆ" })).toBeVisible();
  await expect(body.getByRole("columnheader", { name: "Đơn giá" })).toBeVisible();

  await page.goto("/hop-dong?tab=lao-dong");
  await page.getByLabel("Tìm hợp đồng").fill("cong chinh");
  await page.getByRole("search").getByRole("button", { name: "Tìm" }).click();
  await expect(page.getByRole("link", { name: contractNo })).toBeVisible();
  await expect(page.getByTestId("dong-khop").first()).toContainText("Cổng chính");

  await loginAs(page, U.accountant);
  await page.goto(url);
  await expect(page).toHaveURL(/\/khong-co-quyen/);
  await page.goto("/hop-dong");
  await expect(page.getByRole("link", { name: "HĐ lao động" })).toHaveCount(0);
});

test("quản lý soạn HĐ dịch vụ từ mẫu → để trống thì không duyệt được → điền → quản trị duyệt → in", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto(`/hop-dong/soan?mau=${DOT3.templates.service}&hd=${DOT3.serviceContracts.draft}`);
  await expect(page.getByTestId("khoa-ten_khach_hang")).toBeVisible();
  await page.getByLabel("Ngày ký").fill("20/12/2026");
  await page.getByRole("button", { name: "Xem lại" }).click();
  await expect(page.getByRole("status")).toContainText("{{gia_tri_hop_dong}}");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page).toHaveURL(/\/hop-dong\/van-ban\//);
  await expect(page.getByTestId("chan-duyet")).toContainText("Người soạn không tự duyệt được");
  const draftUrl = page.url();

  await loginAs(page, U.admin);
  await page.goto(draftUrl);
  await expect(page.getByTestId("chan-duyet")).toContainText("Còn 1 chỗ chưa điền: {{gia_tri_hop_dong}}");
  await expect(page.getByRole("button", { name: "Duyệt văn bản" })).toHaveCount(0);

  await loginAs(page, U.managerHn);
  await page.goto(`/hop-dong/soan?mau=${DOT3.templates.service}&hd=${DOT3.serviceContracts.draft}`);
  await page.getByLabel("Ngày ký").fill("20/12/2026");
  await page.getByLabel("Giá trị hợp đồng").fill("540.000.000 ₫");
  await page.getByRole("button", { name: "Xem lại" }).click();
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page).toHaveURL(/\/hop-dong\/van-ban\//);
  const okUrl = page.url();

  await loginAs(page, U.admin);
  await page.goto(okUrl);
  await page.getByRole("button", { name: "Duyệt văn bản" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.getByText("Đã duyệt văn bản")).toBeVisible();
  await page.getByRole("link", { name: "Bản in" }).click();
  await expect(page.getByTestId("van-ban")).toContainText("540.000.000");
  expect(await page.locator("article").innerText()).not.toContain("{{");
});

test("mở trang Hợp đồng khi có HĐ sắp hết hạn: tab Sắp hết hạn, đúng 1 thư nhắc mỗi HĐ, mở lại không sinh thêm", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto("/hop-dong");
  await expect(page.getByTestId("nhac-han")).toBeVisible();
  await page.getByRole("link", { name: /Sắp hết hạn/ }).click();
  const row = page.getByRole("row", { name: /HĐ dịch vụ/ });
  await expect(row).toHaveCount(1);
  await row.getByRole("link").first().click();
  const reminders = page.locator("#nhac-han").getByRole("row");
  await expect(reminders).toHaveCount(2);
  await page.goto("/hop-dong");
  await page.goto(`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}`);
  await expect(page.locator("#nhac-han").getByRole("row")).toHaveCount(2);
  await page.locator("#nhac-han").getByRole("button", { name: "Đã xử lý" }).click();
  await expect(page.getByText("Đã tắt nhắc hạn")).toBeVisible();

  // Hộp thư đi: mỗi HĐ sắp hết hạn đúng một thư, kể cả sau khi người khác mở lại Hợp đồng và Tổng quan
  await loginAs(page, U.admin);
  await page.goto("/hop-dong");
  await page.goto("/tong-quan");
  await page.goto(`/he-thong/audit-log?module=contract&doi_tuong=service_contract`);
  await expect(page.getByRole("row", { name: /contract\.reminder\.create/ })).toHaveCount(1);
  await expect(page.getByRole("row", { name: /contract\.reminder\.create/ })).toContainText(DOT3.serviceContracts.c1);
});

test("tab Hợp đồng dịch vụ của khách hàng liên kết sang Hợp đồng", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto(`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}`);
  const contractNo = (await page.locator("h1").first().textContent())!.replace("HĐ ", "").trim();
  await page.locator("h1").first().locator("..").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/khach-hang\//);
  await page.getByRole("tab", { name: "Hợp đồng dịch vụ" }).click();
  await page.getByRole("link", { name: contractNo }).click();
  await expect(page).toHaveURL(new RegExp(`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}$`));
});
