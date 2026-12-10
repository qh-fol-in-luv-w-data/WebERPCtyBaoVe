import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { buildSiteBoard } from "@/lib/data/patrol";
import { addPatrolPoint, addPatrolSchedule, getSiteDetail, listSiteRows } from "@/lib/data/sites";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { ensureSlotsFor, getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const schedule = (patrolPointId: string) => ({
  patrolPointId, daysOfWeek: ["0", "1", "2", "3", "4", "5", "6"], windowStart: "22:00", windowEnd: "06:00",
  intervalMinutes: "60", graceMinutes: "10", minPhotos: "1", checklistTemplateId: "ck-01", effectiveFrom: "2026-12-11", effectiveTo: "",
});

describe("mục tiêu", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("quản lý HN thấy 3 mục tiêu HN", () => {
    expect(listSiteRows(ctxFor(IDS.users.managerHn)).map((r) => r.code)).toEqual(["S01", "S02", "S03"]);
  });
  it("thêm điểm: mã tự sinh S01-P5, ghi audit trên mục tiêu", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const res = addPatrolPoint(ctx, IDS.sites.s1, { name: "Cổng phụ", instruction: "Kiểm tra khóa cổng phụ" });
    expect(res).toMatchObject({ ok: true, data: { code: "S01-P5" } });
    expect(getSiteDetail(ctx, IDS.sites.s1).activity[0]!.summary).toBe("Thêm điểm tuần tra S01-P5 – Cổng phụ");
  });
  it("chỉ huy không cấu hình được; quản lý HN không cấu hình được mục tiêu HCM", () => {
    expect(() => addPatrolPoint(ctxFor(IDS.users.commanderS1), IDS.sites.s1, { name: "X", instruction: "Y" })).toThrow(ForbiddenError);
    expect(() => addPatrolPoint(ctxFor(IDS.users.managerHn), IDS.sites.s4, { name: "X", instruction: "Y" })).toThrow(ForbiddenError);
  });
  it("lịch đêm 22:00–06:00 mỗi 60 phút → ngày mai điểm mới có 8 ô (kể cả khi ô ngày mai đã sinh trước)", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    ensureSlotsFor("2026-12-11");
    const p = addPatrolPoint(ctx, IDS.sites.s1, { name: "Cổng phụ", instruction: "Kiểm tra khóa cổng phụ" });
    if (!p.ok) throw new Error(p.error);
    expect(addPatrolSchedule(ctx, IDS.sites.s1, schedule(p.data.id)).ok).toBe(true);
    const row = buildSiteBoard(getDb(), IDS.sites.s1, "2026-12-11", new Date(DEMO_NOW)).rows.find((r) => r.point.id === p.data.id)!;
    expect(row.cells.filter(Boolean)).toHaveLength(8);
    expect(buildSiteBoard(getDb(), IDS.sites.s1, "2026-12-10", new Date(DEMO_NOW)).rows.find((r) => r.point.id === p.data.id)!.cells.filter(Boolean)).toHaveLength(0);
  });
  it("lịch sai: chu kỳ ngoài khoảng, giờ bắt đầu = kết thúc, không chọn ngày", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = getDb().patrolPoints.find((x) => x.siteId === IDS.sites.s1)!.id;
    const r1 = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), intervalMinutes: "5" });
    const r2 = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), windowEnd: "22:00" });
    const r3 = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), daysOfWeek: [] });
    expect(!r1.ok && r1.fieldErrors?.intervalMinutes).toBe("Chu kỳ từ 15 đến 240 phút");
    expect(!r2.ok && r2.fieldErrors?.windowEnd).toBe("Giờ kết thúc phải khác giờ bắt đầu");
    expect(!r3.ok && r3.fieldErrors?.daysOfWeek).toBe("Chọn ít nhất một ngày");
  });
  it("điểm tuần tra phải thuộc mục tiêu", () => {
    const other = getDb().patrolPoints.find((x) => x.siteId === IDS.sites.s2)!.id;
    const r = addPatrolSchedule(ctxFor(IDS.users.managerHn), IDS.sites.s1, schedule(other));
    expect(!r.ok && r.fieldErrors?.patrolPointId).toBe("Điểm tuần tra không thuộc mục tiêu này");
  });
});
