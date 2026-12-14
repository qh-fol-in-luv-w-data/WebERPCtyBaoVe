import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { DEMO_NOW } from "@/lib/mock/fixtures";

export async function resetData(request: APIRequestContext, now: string = DEMO_NOW) {
  const res = await request.post("/api/test/reset", { data: { now } });
  if (!res.ok()) throw new Error(`reset thất bại: ${res.status()} (server phải chạy với E2E=1)`);
}

export async function setClock(request: APIRequestContext, now: string | null) {
  await request.post("/api/test/clock", { data: { now } });
}

/** Đăng nhập giả bằng cookie (Task 8 tạo cookie `weberp_uid`) */
export async function loginAs(page: Page, userId: string) {
  const baseURL = test.info().project.use.baseURL!;
  await page.context().addCookies([{ name: "weberp_uid", value: userId, url: baseURL }]);
}

/** Quản trị tạo tài khoản app cho một bảo vệ chưa có tài khoản (qua màn Người dùng); trả mã người dùng */
export async function createGuardAccount(page: Page, guard: { username: string; employeeCode: string; siteCode: string }): Promise<string> {
  await page.goto("/he-thong/nguoi-dung");
  await page.getByRole("button", { name: "Thêm người dùng" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Tên đăng nhập").fill(guard.username);
  await sheet.getByLabel("Tên hiển thị").fill(`Bảo vệ ${guard.employeeCode}`);
  await sheet.getByLabel("Vai trò").selectOption({ label: "Nhân viên bảo vệ" });
  const pick = async (label: string, prefix: string) => {
    const value = await sheet.getByLabel(label).locator("option").filter({ hasText: new RegExp(`^${prefix} `) }).getAttribute("value");
    await sheet.getByLabel(label).selectOption(value);
  };
  await pick("Phạm vi", guard.siteCode);
  await pick("Hồ sơ nhân viên", guard.employeeCode);
  await sheet.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page).toHaveURL(/\/he-thong\/nguoi-dung\/u-\d+$/);
  return page.url().split("/").at(-1)!;
}
