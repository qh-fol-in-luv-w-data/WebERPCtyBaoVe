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

const newPoint = (): string => {
  const p = addPatrolPoint(ctxFor(IDS.users.managerHn), IDS.sites.s1, { name: "Cổng phụ", instruction: "Kiểm tra khóa cổng phụ" });
  if (!p.ok) throw new Error(p.error);
  return p.data.id;
};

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

  // Review cuối I4: lịch có effectiveFrom quá khứ bị từ chối (trước đây được nhận và chỉ không sinh ô quá khứ đã sinh)
  it("lịch hiệu lực từ ngày đã qua → lỗi tại trường, không thêm lịch/ô", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = newPoint();
    const before = { schedules: getDb().schedules.length, slots: getDb().slots.length };
    const r = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), effectiveFrom: "2026-12-07" });
    expect(r).toEqual({ ok: false, error: "Thông tin chưa hợp lệ. Kiểm tra các trường được đánh dấu.", fieldErrors: { effectiveFrom: "Ngày bắt đầu hiệu lực không được trước hôm nay (10/12/2026)" } });
    expect(getDb().schedules).toHaveLength(before.schedules);
    expect(getDb().slots).toHaveLength(before.slots);
  });
  it("lịch hiệu lực hôm nay chỉ thêm các ô hôm nay chưa đến hạn", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = newPoint();
    const r = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), effectiveFrom: "2026-12-10" });
    if (!r.ok) throw new Error(r.error);
    const mine = getDb().slots.filter((sl) => sl.scheduleId === r.data.id);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((sl) => Date.parse(sl.dueAt) > new Date(DEMO_NOW).getTime())).toBe(true);
  });
  it("lịch lưu thời điểm tạo; ngày trước ngày tạo không sinh ô dù được mở về sau", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = newPoint();
    const r = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), effectiveFrom: "2026-12-10" });
    if (!r.ok) throw new Error(r.error);
    const sch = getDb().schedules.find((x) => x.id === r.data.id)!;
    expect(sch.createdAt).toBe("2026-12-10T21:30:00+07:00");
    // Dữ liệu cũ/sửa tay lùi effectiveFrom: ensureSlotsFor ngày quá khứ chưa sinh vẫn không sinh ô hồi tố
    sch.effectiveFrom = "2026-12-01";
    ensureSlotsFor("2026-12-05");
    expect(getDb().slots.some((sl) => sl.scheduleId === sch.id && sl.slotDate < "2026-12-10")).toBe(false);
  });

  // Review cuối I3: lịch chồng khung giờ cùng điểm làm mất ô khỏi lưới
  it("lịch chồng khoảng ngày + khung giờ với lịch đang hiệu lực của cùng điểm → lỗi trường", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = newPoint();
    expect(addPatrolSchedule(ctx, IDS.sites.s1, schedule(pt)).ok).toBe(true);   // 22:00–06:00 mọi ngày từ 11/12
    const same = addPatrolSchedule(ctx, IDS.sites.s1, schedule(pt));
    expect(!same.ok && same.fieldErrors?.windowStart).toBe("Trùng khung giờ với lịch đang hiệu lực của điểm này (22:00–06:00)");
    // Chồng một phần qua nửa đêm, chỉ thứ Hai
    const partial = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), daysOfWeek: ["1"], windowStart: "05:00", windowEnd: "07:00" });
    expect(partial.ok).toBe(false);
    // Kề nhau (06:00–22:00) không chồng → nhận
    expect(addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), windowStart: "06:00", windowEnd: "22:00", intervalMinutes: "120" }).ok).toBe(true);
    expect(getDb().schedules.filter((x) => x.patrolPointId === pt)).toHaveLength(2);
  });
  it("lịch cùng giờ nhưng khoảng ngày không giao nhau → nhận", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = newPoint();
    expect(addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), effectiveTo: "2026-12-20" }).ok).toBe(true);
    expect(addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), effectiveFrom: "2026-12-21" }).ok).toBe(true);
    expect(addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), effectiveFrom: "2026-12-15", effectiveTo: "2026-12-16" }).ok).toBe(false);
  });
  it("điểm đã ngưng không thêm được lịch; điểm seed (đã kín 24 giờ) không thêm được lịch chồng", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const seedPt = getDb().patrolPoints.find((x) => x.siteId === IDS.sites.s1)!;
    expect(addPatrolSchedule(ctx, IDS.sites.s1, schedule(seedPt.id)).ok).toBe(false);
    const pt = newPoint();
    getDb().patrolPoints.find((x) => x.id === pt)!.active = false;
    const r = addPatrolSchedule(ctx, IDS.sites.s1, schedule(pt));
    expect(!r.ok && r.fieldErrors?.patrolPointId).toBe("Điểm tuần tra đã ngưng hoạt động");
  });
  it("hai ô cùng nhãn giờ của cùng điểm (dữ liệu cũ) đều hiện trên lưới, cột riêng, đủ trong tổng", () => {
    const db = getDb();
    const base = db.schedules.find((x) => x.id === "sch-pt-1-1-dem")!;
    db.schedules.push({ ...base, id: "sch-pt-1-1-dem-trung" });
    const board = buildSiteBoard(db, IDS.sites.s1, "2026-12-11", new Date(DEMO_NOW));
    const row = board.rows.find((r) => r.point.id === "pt-1-1")!;
    expect(row.cells.filter(Boolean)).toHaveLength(24);
    expect(board.columns.filter((c) => c === "22:00")).toHaveLength(2);
    expect(board.columns).toHaveLength(24);
    expect(board.summary.total).toBe(4 * 16 + 8);
    expect(new Set(row.cells.filter(Boolean).map((c) => c!.slotId)).size).toBe(24);
  });
  it("mục tiêu hết liên kết dự án vẫn liệt kê (dự án \"—\") và không thêm được lịch", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    for (const ps of getDb().projectSites) if (ps.siteId === IDS.sites.s1) ps.toDate = "2026-12-01";
    expect(listSiteRows(ctx).find((r) => r.id === IDS.sites.s1)!.projectName).toBe("—");
    expect(getSiteDetail(ctx, IDS.sites.s1).project.name).toBe("—");
    const pt = getDb().patrolPoints.find((x) => x.siteId === IDS.sites.s1)!.id;
    const r = addPatrolSchedule(ctx, IDS.sites.s1, schedule(pt));
    expect(r).toEqual({ ok: false, error: "Mục tiêu chưa thuộc dự án nào đang hoạt động" });
  });
  // Vòng N1 (Ruling F-4): tuân thủ 7 ngày không đổi theo việc đã mở lưới ngày nào
  it("compliance7d: như nhau trước và sau khi sinh ô một ngày cũ; ghi chú phủ dữ liệu 2/7 ngày", () => {
    const ctx = ctxFor(IDS.users.admin);
    const rows = listSiteRows(ctx);
    const detail = getSiteDetail(ctx, IDS.sites.s1);
    expect(rows[0]!.coverage7d).toEqual({ days: 2, total: 7 });
    expect(detail.coverage7d).toEqual({ days: 2, total: 7 });
    for (const d of ["2026-12-05", "2026-12-04"]) ensureSlotsFor(d);
    expect(listSiteRows(ctxFor(IDS.users.admin))).toEqual(rows);
    expect(getSiteDetail(ctxFor(IDS.users.admin), IDS.sites.s1).compliance7d).toBe(detail.compliance7d);
  });
});
