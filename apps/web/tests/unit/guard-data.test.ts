import { beforeEach, describe, expect, it } from "vitest";
import { guardSlots, guardToday } from "@/lib/data/guard";
import { ForbiddenError } from "@/lib/data/errors";
import { formatTime } from "@/lib/domain/format";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("app bảo vệ – ô của mục tiêu", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("21:30: 4 ô 20:00–22:00 đang mở (mỗi điểm một ô), ô kế tiếp mở lúc 22:00", () => {
    const t = guardToday(ctxFor(IDS.users.guardS1));
    expect(t.siteName).toBe("An Phú Tower (demo)");
    expect(t.open.map((s) => s.pointCode)).toEqual(["S01-P1", "S01-P2", "S01-P3", "S01-P4"]);
    expect(t.open.every((s) => formatTime(s.opensAt) === "20:00" && formatTime(s.dueAt) === "22:00")).toBe(true);
    expect(formatTime(t.next!.opensAt)).toBe("22:00");
    expect(t.open[0]!.checklist).toHaveLength(4);
  });
  it("chỉ lấy ô của mục tiêu được gán; ô đã nộp là done, quá ân hạn không nộp là missed", () => {
    const slots = guardSlots(ctxFor(IDS.users.guardS4));
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => s.pointCode.startsWith("S04-"))).toBe(true);
    const past = slots.filter((s) => Date.parse(s.graceUntil) < Date.parse(DEMO_NOW));
    expect(past.every((s) => s.state === "done" || s.state === "missed")).toBe(true);
    expect(past.filter((s) => s.state === "missed").every((s) => s.status === "missed")).toBe(true);
  });
  it("chỉ huy mục tiêu cũng dùng được app; quản trị (phạm vi công ty) bị từ chối", () => {
    expect(guardToday(ctxFor(IDS.users.commanderS1)).open).toHaveLength(4);
    expect(() => guardToday(ctxFor(IDS.users.admin))).toThrow(ForbiddenError);
  });
});
