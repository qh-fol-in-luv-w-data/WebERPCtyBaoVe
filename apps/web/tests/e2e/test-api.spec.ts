import { expect, test } from "@playwright/test";
import { DEMO_NOW } from "@/lib/mock/fixtures";

test("reset trả về giờ cố định", async ({ request }) => {
  const res = await request.post("/api/test/reset", { data: { now: DEMO_NOW } });
  expect(res.status()).toBe(200);
  expect((await res.json()).now).toBe(new Date(DEMO_NOW).toISOString());
});
