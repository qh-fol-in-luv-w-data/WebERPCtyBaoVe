import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/test/clock/route";
import { DEMO_NOW } from "@/lib/mock/fixtures";
import { getNow, resetDb } from "@/lib/mock/store";

// Review cuối S11 (M12): chuỗi ngày sai → 400, không làm đồng hồ thành Invalid Date
const call = (body: unknown) => POST(new Request("http://x/api/test/clock", { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) }));

describe("POST /api/test/clock", () => {
  beforeEach(() => { vi.stubEnv("E2E", "1"); resetDb({ now: DEMO_NOW }); });
  afterEach(() => vi.unstubAllEnvs());

  it.each([{ now: "khong-phai-ngay" }, { now: "2026-13-45T99:00:00+07:00" }, { now: 123 }, {}, "{hỏng"])("thân %j → 400, giữ nguyên đồng hồ", async (body) => {
    const res = await call(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false });
    expect(getNow().toISOString()).toBe(new Date(DEMO_NOW).toISOString());
  });
  it("ngày hợp lệ → đặt giờ; null → về giờ thật", async () => {
    expect((await call({ now: "2026-12-10T22:11:00+07:00" })).status).toBe(200);
    expect(getNow().toISOString()).toBe(new Date("2026-12-10T22:11:00+07:00").toISOString());
    expect((await call({ now: null })).status).toBe(200);
    expect(Number.isNaN(getNow().getTime())).toBe(false);
  });
  it("ngoài chế độ E2E → 404", async () => {
    vi.stubEnv("E2E", "0");
    expect((await call({ now: DEMO_NOW })).status).toBe(404);
  });
});
