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

test("nhân sự soạn khóa → bài học → câu hỏi → phát hành → giao; học viên thấy khóa trên app", async ({ page }) => {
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

  await loginAs(page, IDS.users.guardS4);
  await page.goto("/m/hoc-tap");
  await expect(page.getByRole("link", { name: /Giao tiếp với khách hàng/ })).toBeVisible();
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
