import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";
import { seedNow } from "../seed-expect";

const openSlotId = () => {
  const db = seedNow();
  const p1 = db.patrolPoints.find((p) => p.code === "S01-P1")!;
  return db.slots.find((s) => s.patrolPointId === p1.id && s.opensAt === "2026-12-10T20:00:00+07:00")!.id;
};
const body = (clientId: string) => ({
  clientId, slotId: openSlotId(), capturedAt: "2026-12-10T21:31:00+07:00",
  photos: [{ dataUrl: `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("anh-api")]).toString("base64")}`, aHash: "0123456789abcdef" }],
  answers: seedNow().checklists[0]!.items.map((it) => ({ itemId: it.id, result: "safe" })),
});

test.beforeEach(async ({ request }) => resetData(request));

test("nộp qua API: 201 → gửi lặp cùng clientId 200 → chưa đăng nhập 401", async ({ page, playwright }) => {
  await loginAs(page, IDS.users.guardS1);
  const first = await page.request.post("/api/m/submissions", { data: body("api-test-0001") });
  expect(first.status()).toBe(201);
  expect(await first.json()).toMatchObject({ status: "on_time", replay: false });
  const again = await page.request.post("/api/m/submissions", { data: body("api-test-0001") });
  expect(again.status()).toBe(200);
  expect(await again.json()).toMatchObject({ replay: true });

  const anon = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const res = await anon.post("/api/m/submissions", { data: body("api-test-0002") });
  expect(res.status()).toBe(401);
  await anon.dispose();
});

test("X-Queue-Owner: khác phiên → 409 OWNER_MISMATCH và không ghi; đúng phiên → 201; không gửi header → như cũ", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  const bad = await page.request.post("/api/m/submissions", { headers: { "X-Queue-Owner": IDS.users.guardS4 }, data: body("api-test-0101") });
  expect(bad.status()).toBe(409);
  expect(await bad.json()).toMatchObject({ code: "OWNER_MISMATCH" });
  // không ghi: gửi lại cùng clientId với header đúng phải là 201 (lần tạo mới), không phải 200 (replay)
  const ok = await page.request.post("/api/m/submissions", { headers: { "X-Queue-Owner": IDS.users.guardS1 }, data: body("api-test-0101") });
  expect(ok.status()).toBe(201);
  expect(await ok.json()).toMatchObject({ replay: false });
  const noHeader = await page.request.post("/api/m/submissions", { data: body("api-test-0101") });
  expect(noHeader.status()).toBe(200);
});

test("API từ chối: bảo vệ mục tiêu khác 403, ô lạ 404, dữ liệu sai 400, sai Content-Type 415, quá lớn 413", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  const db = seedNow();
  const s4Point = db.patrolPoints.find((p) => p.code === "S04-P1")!;
  const s4Slot = db.slots.find((s) => s.patrolPointId === s4Point.id && s.opensAt === "2026-12-10T20:00:00+07:00")!.id;
  const other = await page.request.post("/api/m/submissions", { data: { ...body("api-test-0003"), slotId: s4Slot } });
  expect(other.status()).toBe(403);
  expect(await other.json()).toMatchObject({ code: "FORBIDDEN" });

  const unknown = await page.request.post("/api/m/submissions", { data: { ...body("api-test-0004"), slotId: "khong-ton-tai" } });
  expect(unknown.status()).toBe(404);

  const bad = await page.request.post("/api/m/submissions", { data: { ...body("api-test-0005"), photos: [] } });
  expect(bad.status()).toBe(400);
  expect(await bad.json()).toMatchObject({ code: "INVALID", fieldErrors: { photos: "Cần ít nhất 1 ảnh" } });

  const wrongType = await page.request.post("/api/m/submissions", { headers: { "content-type": "text/plain" }, data: JSON.stringify(body("api-test-0006")) });
  expect(wrongType.status()).toBe(415);

  const huge = await page.request.post("/api/m/submissions", { data: { ...body("api-test-0007"), note: "x".repeat(6_000_000) } });
  expect(huge.status()).toBe(413);
});
