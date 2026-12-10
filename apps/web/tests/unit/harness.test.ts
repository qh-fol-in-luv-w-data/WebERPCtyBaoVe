import { describe, expect, it } from "vitest";

describe("harness", () => {
  it("chạy được TypeScript và alias @", async () => {
    const mod = await import("@/app/page");
    expect(typeof mod.default).toBe("function");
  });
});
