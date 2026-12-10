import { test, type APIRequestContext, type Page } from "@playwright/test";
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
