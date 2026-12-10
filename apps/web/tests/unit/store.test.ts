import { beforeEach, describe, expect, it } from "vitest";
import { ensureSlotsFor, getDb, getNow, nextId, resetDb, setNow } from "@/lib/mock/store";
import { DEMO_NOW } from "@/lib/mock/fixtures";

describe("store", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("getNow dùng giờ cố định sau reset", () => {
    expect(getNow().toISOString()).toBe(new Date(DEMO_NOW).toISOString());
  });
  it("setNow đổi đồng hồ, null quay về giờ thật", () => {
    setNow("2026-12-11T08:00:00+07:00");
    expect(getNow().toISOString()).toBe("2026-12-11T01:00:00.000Z");
    setNow(null);
    expect(Math.abs(getNow().getTime() - Date.now())).toBeLessThan(1000);
  });
  it("reset xóa thay đổi", () => {
    getDb().employees.pop();
    resetDb({ now: DEMO_NOW });
    expect(getDb().employees).toHaveLength(40);
  });
  it("nextId tăng dần và duy nhất", () => {
    const a = nextId("emp");
    const b = nextId("emp");
    expect(a).not.toBe(b);
  });
  it("ensureSlotsFor sinh ô một lần cho ngày mới", () => {
    const before = getDb().slots.length;
    ensureSlotsFor("2026-12-11");
    const after = getDb().slots.length;
    expect(after - before).toBe(40 * 8);
    ensureSlotsFor("2026-12-11");
    expect(getDb().slots.length).toBe(after);
  });
});
