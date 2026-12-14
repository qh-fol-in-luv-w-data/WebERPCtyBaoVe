import { expect, test } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const seed = seedNow();
const guardS4 = seed.employees.find((e) => e.id === seed.users.find((u) => u.id === IDS.users.guardS4)!.employeeId)!;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("nhân sự soạn khóa → bài học → câu hỏi → phát hành → giao", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/dao-tao/khoa-hoc");
  await page.getByRole("button", { name: "Tạo khóa học" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mã khóa").fill("GT01");
  await dialog.getByLabel("Nhóm nội dung").selectOption("culture");
  await dialog.getByLabel("Tên khóa học").fill("Giao tiếp với khách hàng");
  await dialog.getByRole("button", { name: "Tạo khóa học" }).click();
  await page.getByRole("link", { name: "Giao tiếp với khách hàng" }).click();

  await page.getByRole("button", { name: "Phát hành" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Phát hành" }).click();
  await expect(page.getByText("Thêm ít nhất 1 bài học trước khi phát hành.")).toBeVisible();

  await page.getByRole("tab", { name: "Nội dung" }).click();
  await page.getByRole("button", { name: "Thêm bài học" }).click();
  await dialog.getByLabel("Tên bài").fill("Chào hỏi đúng cách");
  await dialog.getByLabel("Nội dung", { exact: false }).last().fill("Đứng thẳng, mỉm cười, chào trước khi hỏi khách.");
  await dialog.getByRole("button", { name: "Thêm bài" }).click();
  await expect(page.getByTestId("bai-hoc-item")).toHaveCount(1);

  await page.getByRole("tab", { name: "Bài kiểm tra" }).click();
  await page.getByRole("button", { name: "Tạo bài kiểm tra" }).click();
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await page.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await dialog.getByLabel("Câu hỏi", { exact: false }).last().fill("Gặp khách thì làm gì trước?");
  await dialog.getByLabel("Phương án 1", { exact: true }).fill("Chào khách");
  await dialog.getByLabel("Phương án 2", { exact: true }).fill("Hỏi giấy tờ");
  await dialog.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await expect(dialog.getByText("Đánh dấu đúng 1 phương án đúng")).toBeVisible();
  await dialog.getByLabel("Phương án 1 là đáp án đúng").check();
  await dialog.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await expect(page.getByTestId("cau-hoi-item")).toContainText("Chào khách (đúng)");

  await page.getByRole("button", { name: "Phát hành" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Phát hành" }).click();
  await page.getByRole("button", { name: "Giao khóa" }).click();
  await dialog.getByLabel("Tìm nhân viên").fill(guardS4.code);
  await dialog.getByRole("checkbox", { name: new RegExp(guardS4.code) }).check();
  await dialog.getByRole("button", { name: "Giao", exact: true }).click();
  await expect(page.getByText("Đã giao 1 lượt")).toBeVisible();
  await page.getByRole("tab", { name: "Học viên & kết quả" }).click();
  await expect(page.getByRole("row", { name: new RegExp(guardS4.fullName) })).toContainText("Chưa học");
});

test("sửa khóa đã có người học → phiên bản 2; tiến độ học viên của lộ trình", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}`);
  await page.getByRole("tab", { name: "Nội dung" }).click();
  await expect(page.getByText(/Sửa nội dung sẽ tạo phiên bản 2/)).toBeVisible();
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Thêm bài học" }).click();
  await dialog.getByLabel("Tên bài").fill("Sơ đồ thoát hiểm");
  await dialog.getByLabel("Loại nội dung").selectOption("image");
  await dialog.getByRole("button", { name: "Thêm bài" }).click();
  await expect(page).not.toHaveURL(new RegExp(`/${DOT2.courses.pc01}(\\?|$)`));
  await expect(page.getByTestId("bai-hoc-item")).toHaveCount(3);
  await expect(page.getByTestId("bai-hoc-item").last()).toContainText("Hình ảnh");
  // Sửa tiếp bản mới thì ở lại bản đó
  await page.getByRole("button", { name: "Sửa Sơ đồ thoát hiểm" }).click();
  await dialog.getByLabel("Tên bài").fill("Sơ đồ thoát hiểm tầng hầm");
  await dialog.getByRole("button", { name: "Lưu bài" }).click();
  await expect(page.getByTestId("bai-hoc-item").last()).toContainText("Sơ đồ thoát hiểm tầng hầm");
  await page.getByRole("tab", { name: "Bài kiểm tra" }).click();
  await page.getByRole("button", { name: "Sửa câu 2" }).click();
  await dialog.locator("#content").fill("Gọi số nào để báo cháy?");
  await dialog.getByRole("button", { name: "Lưu câu hỏi" }).click();
  await expect(page.getByTestId("cau-hoi-item").nth(1)).toContainText("Gọi số nào để báo cháy?");
  await page.getByRole("tab", { name: "Thông tin chung" }).click();
  await expect(page.locator("#thong-tin")).toContainText("2 (đang xem)");
  // Bản cũ giữ nguyên và chỉ để xem
  await page.locator("#thong-tin").getByRole("link", { name: "1", exact: true }).click();
  await expect(page.getByRole("note").first()).toContainText("chỉ để xem");
  await expect(page.getByRole("button", { name: "Giao khóa" })).toHaveCount(0);
  await page.goto(`/dao-tao/lo-trinh/${DOT2.paths.newHire}`);
  await page.getByRole("tab", { name: "Tiến độ học viên" }).click();
  await expect(page.getByRole("region", { name: "Tiến độ học viên" }).getByRole("row").nth(1)).toContainText(/\d\/3/);
});

test("thêm khóa vào lộ trình; quản lý chỉ xem", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/dao-tao/lo-trinh/${DOT2.paths.newHire}`);
  await page.getByRole("button", { name: "Thêm khóa học" }).click();
  await page.getByRole("dialog").getByLabel("Khóa học", { exact: false }).first().selectOption(DOT2.courses.pc01);
  await page.getByRole("dialog").getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(page.locator("#khoa-trong-lo-trinh").getByRole("row", { name: /PC01/ })).toContainText("Có");
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}`);
  await expect(page.getByRole("heading", { level: 1, name: "Phòng cháy chữa cháy cơ bản" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Giao khóa" })).toHaveCount(0);
  await page.goto("/dao-tao/hoc-vien");
  await expect(page.getByTestId("kpi-dang-hoc")).not.toContainText(/^0$/);
});
