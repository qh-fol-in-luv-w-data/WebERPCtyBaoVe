import { beforeEach, describe, expect, it } from "vitest";
import { submitPatrol } from "@/lib/data/submissions";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const TODAY = "2026-12-10";
const slotAt = (siteId: string, pointCode: string, opensAt: string) => {
  const db = getDb();
  const point = db.patrolPoints.find((p) => p.siteId === siteId && p.code === pointCode)!;
  return db.slots.find((s) => s.patrolPointId === point.id && s.slotDate === TODAY && s.opensAt === opensAt)!;
};
const open = (code: string) => slotAt(IDS.sites.s1, code, `${TODAY}T20:00:00+07:00`);
const JPEG_HEAD = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const photo = (seed: string, aHash = "0123456789abcdef") => ({ dataUrl: `data:image/jpeg;base64,${Buffer.concat([JPEG_HEAD, Buffer.from(`anh-${seed}`)]).toString("base64")}`, aHash });
const allSafe = () => getDb().checklists[0]!.items.map((it) => ({ itemId: it.id, result: "safe" as const }));
const input = (over: Record<string, unknown> = {}) => ({
  clientId: `c-${Math.random().toString(36).slice(2, 12)}`, slotId: open("S01-P1").id, capturedAt: `${TODAY}T21:32:00+07:00`,
  photos: [photo("1")], answers: allSafe(), ...over,
});

describe("nộp tuần tra", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("nộp trong cửa sổ → đúng giờ; giữ giờ thiết bị, ghi giờ server, có audit", () => {
    const res = submitPatrol(ctxFor(IDS.users.guardS1), input());
    expect(res).toMatchObject({ ok: true, httpStatus: 201, data: { status: "on_time", replay: false } });
    const sub = getDb().submissions.at(-1)!;
    expect(sub.capturedAtDevice).toBe(`${TODAY}T21:32:00+07:00`);
    expect(sub.receivedAtServer).toBe(`${TODAY}T21:30:00+07:00`);
    expect(getDb().audit.at(-1)!.summary).toBe("Nộp tuần tra S01-P1 lúc 21:32");
  });
  it("gửi lặp cùng clientId (hàng đợi gửi lại) → trả bản cũ, không tạo bản mới", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const body = input();
    const first = submitPatrol(ctx, body);
    const again = submitPatrol(ctx, body);
    expect(again).toMatchObject({ ok: true, httpStatus: 200, data: { replay: true } });
    expect(first.ok && again.ok && again.data.id === first.data.id).toBe(true);
    expect(getDb().submissions.filter((s) => s.slotId === body.slotId)).toHaveLength(1);
  });
  it("ô đã nộp không nộp lần hai", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    submitPatrol(ctx, input());
    expect(submitPatrol(ctx, input({ photos: [photo("2", "fedcba9876543210")] }))).toMatchObject({ ok: false, httpStatus: 409, code: "SLOT_DONE" });
  });
  it("cùng ảnh (cùng SHA-256) cho ô khác → Ảnh đã được sử dụng; ô kia không đổi", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    submitPatrol(ctx, input());
    const other = open("S01-P2").id;
    const res = submitPatrol(ctx, input({ slotId: other }));
    expect(res).toMatchObject({ ok: false, httpStatus: 409, code: "DUPLICATE_PHOTO", error: "Ảnh đã được sử dụng" });
    expect(getDb().submissions.some((s) => s.slotId === other)).toBe(false);
  });
  it("khác byte → chấp nhận; aHash gần giống (≤ 5 bit) → chỉ gắn cờ", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    submitPatrol(ctx, input({ photos: [photo("1", "0000000000000000")] }));
    const res = submitPatrol(ctx, input({ slotId: open("S01-P2").id, photos: [photo("2", "0000000000000007")] }));
    expect(res.ok).toBe(true);
    expect(getDb().submissions.at(-1)!.nearDuplicate).toBe(true);
  });
  it("không an toàn: thiếu mô tả bị chặn; có mô tả → ô Không an toàn và sinh sự cố đang mở", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const answers = allSafe().map((a, i) => (i === 0 ? { ...a, result: "unsafe" as const } : a));
    expect(submitPatrol(ctx, input({ answers }))).toMatchObject({ ok: false, httpStatus: 422, code: "NOTE_REQUIRED", fieldErrors: { note: "Mô tả tình huống không an toàn" } });
    const before = getDb().incidents.length;
    const res = submitPatrol(ctx, input({ answers, note: "Cổng chính không khóa, đã khóa lại." }));
    expect(res).toMatchObject({ ok: true, data: { status: "unsafe" } });
    expect(getDb().incidents).toHaveLength(before + 1);
    expect(getDb().incidents.at(-1)).toMatchObject({ status: "open", description: "Cổng chính không khóa, đã khóa lại.", siteId: IDS.sites.s1 });
  });
  it("không an toàn sinh đúng một việc cho chỉ huy; gửi lại cùng clientId không sinh thêm (Đợt 2, Q5)", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const body = input({ answers: allSafe().map((a, i) => (i === 0 ? { ...a, result: "unsafe" as const } : a)), note: "Cổng chính không khóa, đã khóa lại." });
    const n = getDb().actionItems.length;
    expect(submitPatrol(ctx, body).ok).toBe(true);
    expect(submitPatrol(ctx, body)).toMatchObject({ ok: true, httpStatus: 200, data: { replay: true } });
    expect(getDb().actionItems).toHaveLength(n + 1);
    expect(getDb().actionItems.at(-1)).toMatchObject({ sourceType: "incident", incidentId: getDb().incidents.at(-1)!.id, siteId: IDS.sites.s1, assigneeUserId: IDS.users.commanderS1, status: "open" });
  });
  it("chưa tới giờ / quá ân hạn / giờ máy nhanh hơn server quá 5 phút", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const night = slotAt(IDS.sites.s1, "S01-P1", `${TODAY}T22:00:00+07:00`).id;
    expect(submitPatrol(ctx, input({ slotId: night }))).toMatchObject({ code: "TOO_EARLY", error: "Chưa đến giờ tuần tra ô này" });
    expect(submitPatrol(ctx, input({ capturedAt: `${TODAY}T22:11:00+07:00` }))).toMatchObject({ code: "CLOCK_AHEAD" });
    setNow(`${TODAY}T22:20:00+07:00`);
    expect(submitPatrol(ctxFor(IDS.users.guardS1), input({ capturedAt: `${TODAY}T22:15:00+07:00` }))).toMatchObject({ code: "TOO_LATE" });
  });
  it("chụp sau hạn nhưng trong ân hạn → trễ", () => {
    setNow(`${TODAY}T22:06:00+07:00`);
    const res = submitPatrol(ctxFor(IDS.users.guardS1), input({ capturedAt: `${TODAY}T22:05:00+07:00` }));
    expect(res).toMatchObject({ ok: true, data: { status: "late" } });
  });
  it("bảo vệ mục tiêu khác, quản trị và dữ liệu sai đều bị từ chối", () => {
    const s4 = slotAt(IDS.sites.s4, "S04-P1", `${TODAY}T20:00:00+07:00`).id;
    expect(submitPatrol(ctxFor(IDS.users.guardS1), input({ slotId: s4 }))).toMatchObject({ httpStatus: 403, code: "FORBIDDEN" });
    expect(submitPatrol(ctxFor(IDS.users.admin), input())).toMatchObject({ httpStatus: 403, code: "FORBIDDEN" });
    const bad = submitPatrol(ctxFor(IDS.users.guardS1), input({ photos: [] }));
    expect(bad).toMatchObject({ httpStatus: 400, code: "INVALID", fieldErrors: { photos: "Cần ít nhất 1 ảnh" } });
  });
});

describe("nộp tuần tra – bảo mật bổ sung", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("id ô không tồn tại → 404, không tạo bản ghi", () => {
    const before = getDb().submissions.length;
    expect(submitPatrol(ctxFor(IDS.users.guardS1), input({ slotId: "khong-ton-tai:2026-12-10:0" }))).toMatchObject({ ok: false, httpStatus: 404, code: "SLOT_NOT_FOUND" });
    expect(getDb().submissions).toHaveLength(before);
  });
  it("chỉ huy mục tiêu khác cũng bị 403 ở ô không thuộc mục tiêu của mình", () => {
    const s4 = slotAt(IDS.sites.s4, "S04-P1", `${TODAY}T20:00:00+07:00`).id;
    const before = getDb().submissions.length;
    expect(submitPatrol(ctxFor(IDS.users.commanderS1), input({ slotId: s4 }))).toMatchObject({ httpStatus: 403, code: "FORBIDDEN" });
    expect(getDb().submissions).toHaveLength(before);
  });
  it("clientId của bảo vệ khác không được phát lại để đọc kết quả → 403", () => {
    const body = input();
    submitPatrol(ctxFor(IDS.users.guardS1), body);
    expect(submitPatrol(ctxFor(IDS.users.commanderS1), body)).toMatchObject({ ok: false, httpStatus: 403, code: "FORBIDDEN" });
  });
  // Review cuối S1 (M1): replay theo clientId chỉ khi cùng ô và cùng ảnh
  it("cùng clientId nhưng khác ô hoặc khác ảnh → 409 CLIENT_ID_CONFLICT, không ghi bản ghi", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const body = input();
    expect(submitPatrol(ctx, body)).toMatchObject({ ok: true, httpStatus: 201 });
    const count = getDb().submissions.length;
    expect(submitPatrol(ctx, { ...body, slotId: open("S01-P2").id })).toMatchObject({ ok: false, httpStatus: 409, code: "CLIENT_ID_CONFLICT" });
    expect(submitPatrol(ctx, { ...body, photos: [photo("khac", "fedcba9876543210")] })).toMatchObject({ ok: false, httpStatus: 409, code: "CLIENT_ID_CONFLICT" });
    expect(getDb().submissions).toHaveLength(count);
    expect(submitPatrol(ctx, body)).toMatchObject({ ok: true, httpStatus: 200, data: { replay: true } });
    expect(getDb().submissions.at(-1)!.payloadHash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("giờ nhận lấy từ đồng hồ server, bỏ qua trường receivedAt do client gửi", () => {
    submitPatrol(ctxFor(IDS.users.guardS1), input({ receivedAtServer: "2020-01-01T00:00:00+07:00", receivedAt: "2020-01-01T00:00:00+07:00" }));
    expect(getDb().submissions.at(-1)!.receivedAtServer).toBe(`${TODAY}T21:30:00+07:00`);
  });
  it("ảnh vượt 1,5 MB → 413; dữ liệu ảnh không phải base64 / không phải JPEG → 400", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const big = { dataUrl: `data:image/jpeg;base64,${Buffer.concat([JPEG_HEAD, Buffer.alloc(1_600_000, 65)]).toString("base64")}`, aHash: "0123456789abcdef" };
    expect(submitPatrol(ctx, input({ photos: [big] }))).toMatchObject({ httpStatus: 413, code: "PHOTO_TOO_LARGE" });
    expect(submitPatrol(ctx, input({ photos: [{ dataUrl: "data:image/jpeg;base64,@@@@", aHash: "0123456789abcdef" }] }))).toMatchObject({ httpStatus: 400, code: "INVALID" });
    expect(submitPatrol(ctx, input({ photos: [{ dataUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", aHash: "0123456789abcdef" }] }))).toMatchObject({ httpStatus: 400, code: "INVALID" });
    expect(submitPatrol(ctx, input({ photos: [photo("1"), photo("2"), photo("3")] }))).toMatchObject({ httpStatus: 400, code: "INVALID" });
    expect(getDb().submissions.some((s) => s.slotId === open("S01-P1").id)).toBe(false);
  });
  it("kiểu dữ liệu sai (không phải object, số, mảng) → 400 không ném lỗi", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    for (const raw of [null, 42, "x", [], { clientId: 1, slotId: {}, photos: "a" }]) expect(submitPatrol(ctx, raw)).toMatchObject({ ok: false, httpStatus: 400, code: "INVALID" });
  });
});

describe("nộp tuần tra – byte đầu JPEG và giờ thiết bị", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("byte không phải JPEG (dù có tiền tố data:image/jpeg) → 400, không ghi bản ghi", () => {
    const fake = { dataUrl: `data:image/jpeg;base64,${Buffer.from("<svg onload=alert(1)>").toString("base64")}`, aHash: "0123456789abcdef" };
    const before = getDb().submissions.length;
    expect(submitPatrol(ctxFor(IDS.users.guardS1), input({ photos: [fake] }))).toMatchObject({ ok: false, httpStatus: 400, code: "INVALID", fieldErrors: { photos: "Ảnh phải là tệp JPEG hợp lệ" } });
    expect(getDb().submissions).toHaveLength(before);
  });
  it("giờ chụp lùi so với giờ server (chụp offline) vẫn được tính theo giờ thiết bị; lưu cả hai giờ", () => {
    setNow(`${TODAY}T22:50:00+07:00`);
    const res = submitPatrol(ctxFor(IDS.users.guardS1), input({ capturedAt: `${TODAY}T21:50:00+07:00` }));
    expect(res).toMatchObject({ ok: true, data: { status: "on_time" } });
    const sub = getDb().submissions.at(-1)!;
    expect(sub.capturedAtDevice).toBe(`${TODAY}T21:50:00+07:00`);
    expect(sub.receivedAtServer).toBe(`${TODAY}T22:50:00+07:00`);
  });
});
