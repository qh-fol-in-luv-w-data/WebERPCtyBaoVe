import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { buildSiteBoard, getSlotDetail, patrolBoard } from "@/lib/data/patrol";
import { SLOT_STATUS_ORDER } from "@/lib/domain/patrol";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const TODAY = "2026-12-10";

describe("lưới tuần tra", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("admin thấy 5 mục tiêu; mỗi điểm 16 ô (8 ca ngày + 8 ca đêm); tổng khớp", () => {
    const b = patrolBoard(ctxFor(IDS.users.admin), { date: TODAY });
    expect(b.boards).toHaveLength(5);
    for (const sb of b.boards) for (const r of sb.rows) expect(r.cells.filter(Boolean)).toHaveLength(16);
    expect(b.summary.total).toBe(b.boards.reduce((n, sb) => n + sb.summary.total, 0));
  });
  it("cột theo giờ mở ô: 06:00 đầu tiên, 22:00 trước 00:00", () => {
    const sb = buildSiteBoard(getDb(), IDS.sites.s1, TODAY, new Date(DEMO_NOW));
    expect(sb.columns[0]).toBe("06:00");
    expect(sb.columns.indexOf("22:00")).toBeLessThan(sb.columns.indexOf("00:00"));
    expect(sb.columns).toHaveLength(16);
  });
  it("chỉ huy chỉ có s-01; xin s-04 bị từ chối", () => {
    const ctx = ctxFor(IDS.users.commanderS1);
    expect(patrolBoard(ctx, { date: TODAY }).boards.map((x) => x.site.id)).toEqual([IDS.sites.s1]);
    expect(() => patrolBoard(ctx, { date: TODAY, siteId: IDS.sites.s4 })).toThrow(ForbiddenError);
  });
  it("lọc dự án p-01 chỉ còn s-01, s-02", () => {
    expect(patrolBoard(ctxFor(IDS.users.admin), { date: TODAY, projectId: IDS.projects.p1 }).boards.map((x) => x.site.id)).toEqual([IDS.sites.s1, IDS.sites.s2]);
  });
  it("ngoại lệ chỉ gồm bỏ sót/không an toàn/trễ, xếp theo mức ưu tiên", () => {
    const ex = patrolBoard(ctxFor(IDS.users.admin), { date: "2026-12-09" }).exceptions;
    expect(ex.length).toBeGreaterThan(0);
    const ranks = ex.map((e) => SLOT_STATUS_ORDER.indexOf(e.status));
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    expect(new Set(ex.map((e) => e.status)).has("on_time")).toBe(false);
  });
  it("chi tiết ô đã nộp có ảnh, người chụp, chênh giờ thiết bị/server", () => {
    const sub = getDb().submissions[0]!;
    const d = getSlotDetail(ctxFor(IDS.users.admin), sub.slotId);
    expect(d.submission!.photos.length).toBeGreaterThan(0);
    expect(d.submission!.employeeName).toBeTruthy();
    expect(typeof d.submission!.driftMinutes).toBe("number");
    expect(d.checklist).toHaveLength(4);
  });
});
