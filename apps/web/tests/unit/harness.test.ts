import { describe, expect, it } from "vitest";

describe("harness", () => {
  it("chạy được TypeScript và alias @", async () => {
    const mod = await import("@/lib/domain/format");
    expect(typeof mod.formatVnd).toBe("function");
  });
});
