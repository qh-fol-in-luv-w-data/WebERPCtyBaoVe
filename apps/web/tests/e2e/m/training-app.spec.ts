import { expect, test, type Page } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";
import { seedNow } from "../seed-expect";

const guard = seedNow().users.find((u) => u.id === IDS.users.guardS1)!;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
});

async function answer(page: Page, picks: string[]) {
  const groups = page.getByTestId("cau-hoi");
  for (const [i, text] of picks.entries()) await groups.nth(i).getByText(text, { exact: true }).click();
}

test("bảo vệ học bài → trượt → làm lại → đạt; điểm hiện ở hồ sơ nhân viên và lý lịch", async ({ page, request }) => {
  await page.goto("/m");
  await page.getByRole("link", { name: /Học: Phòng cháy chữa cháy cơ bản/ }).click();
  await expect(page.getByText("Học xong các bài để mở bài kiểm tra.")).toBeVisible();
  await page.getByRole("link", { name: /Nguyên nhân gây cháy thường gặp/ }).click();
  await expect(page.getByRole("button", { name: /Hoàn thành bài \(còn/ })).toBeDisabled();
  // Tua đồng hồ server qua thời gian đọc tối thiểu
  await setClock(request, "2026-12-10T21:30:15+07:00");
  await page.reload();
  await page.getByRole("button", { name: "Hoàn thành bài" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sử dụng bình chữa cháy" })).toBeVisible();
  await expect(page.getByText("Bản demo không phát video.")).toBeVisible();
  await setClock(request, "2026-12-10T21:30:30+07:00");
  await page.reload();
  await page.getByRole("button", { name: "Hoàn thành bài" }).click();

  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(page.getByTestId("cau-hoi")).toHaveCount(4);
  await answer(page, ["Báo động cho mọi người", "113", "Chỉ chất rắn", "Khói"]);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByTestId("ket-qua")).toContainText("25 điểm · đúng 1/4 câu");
  await expect(page.getByTestId("ket-qua")).toContainText("Còn 2 lượt làm bài.");
  await page.getByRole("link", { name: "Về khóa học" }).click();

  await page.getByRole("button", { name: "Làm lại" }).click();
  await answer(page, ["Báo động cho mọi người", "114", "Chất rắn, lỏng, khí và thiết bị điện", "Gốc lửa"]);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Đạt" })).toBeVisible();
  await page.goto("/m");
  await expect(page.getByRole("link", { name: /Phòng cháy chữa cháy cơ bản/ })).toHaveCount(0);

  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${guard.employeeId}?tab=dao-tao`);
  const row = page.locator("#khoa-dao-tao").getByRole("row", { name: /Phòng cháy chữa cháy cơ bản/ });
  await expect(row).toContainText("100");
  await expect(row).toContainText("10/12/2026");
  await page.goto(`/nhan-su/ly-lich?ids=${guard.employeeId}`);
  await expect(page.getByText(/Phòng cháy chữa cháy cơ bản/).first()).toBeVisible();
});

test("không mở được khóa của người khác và bài còn khóa", async ({ page }) => {
  await page.goto(`/m/hoc-tap/${DOT2.enrollmentPc01}/bai/ls-pc01-2`);
  await expect(page.getByRole("heading", { name: "Sử dụng bình chữa cháy" })).toHaveCount(0);
  await loginAs(page, IDS.users.guardS4);
  await page.goto(`/m/hoc-tap/${DOT2.enrollmentPc01}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
