// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeIndexedDb } from "./fake-indexeddb";
import { flushQueue, listItems, putItem, pruneSent, type QueueItem } from "@/lib/client/offline-queue";
import { sendSubmission } from "@/lib/client/submission-sender";
import type { SubmissionPayload } from "@/lib/domain/submission-schema";

const mkPayload = (clientId: string, capturedAt: string) => ({ clientId, slotId: `slot-${clientId}`, capturedAt, photos: [], answers: [] }) as unknown as SubmissionPayload;
const mkItem = (clientId: string, capturedAt: string, extra: Partial<QueueItem> = {}): QueueItem =>
  ({ clientId, slotId: `slot-${clientId}`, pointLabel: `Điểm ${clientId}`, capturedAt, payload: mkPayload(clientId, capturedAt), ownerId: "u1", state: "pending", updatedAt: Date.now(), ...extra });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const setOnline = (v: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(v);

beforeEach(() => { installFakeIndexedDb(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("flushQueue", () => {
  it("gửi cũ nhất trước, đúng payload/clientId/capturedAt lúc chụp, xóa cờ lỗi và đánh dấu sent", async () => {
    await putItem(mkItem("moi-nhat-0002", "2026-12-10T21:40:00+07:00"));
    await putItem(mkItem("cu-nhat-00001", "2026-12-10T21:32:00+07:00"));
    const sent: SubmissionPayload[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { sent.push(JSON.parse(init.body as string)); return json(201, { status: "on_time" }); }));
    await flushQueue("u1");
    expect(sent.map((p) => [p.clientId, p.capturedAt])).toEqual([["cu-nhat-00001", "2026-12-10T21:32:00+07:00"], ["moi-nhat-0002", "2026-12-10T21:40:00+07:00"]]);
    const items = await listItems();
    expect(items.every((i) => i.state === "sent" && i.status === "on_time")).toBe(true);
    expect(items.every((i) => !("payload" in i) && i.ownerId === "u1" && i.clientId && i.slotId && i.pointLabel && i.capturedAt)).toBe(true);   // đã gửi: không còn ảnh
  });

  it("mục của tài khoản khác: không gửi, không từ chối, vẫn pending và giữ payload", async () => {
    await putItem(mkItem("cua-A-00001", "2026-12-10T21:32:00+07:00", { ownerId: "uA" }));
    await putItem(mkItem("cua-B-00001", "2026-12-10T21:33:00+07:00", { ownerId: "uB" }));
    const sent: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { sent.push(JSON.parse(init.body as string).clientId); return json(201, { status: "on_time" }); }));
    await flushQueue("uB");
    expect(sent).toEqual(["cua-B-00001"]);
    const a = (await listItems()).find((i) => i.clientId === "cua-A-00001")!;
    expect(a).toMatchObject({ state: "pending", ownerId: "uA" });
    expect(a.payload?.clientId).toBe("cua-A-00001");
    expect(a.error).toBeUndefined();
  });

  it("mục bị từ chối cũng bỏ payload", async () => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(422, { code: "TOO_LATE", error: "Quá giờ" })));
    await flushQueue("u1");
    expect((await listItems())[0]).toMatchObject({ state: "rejected", error: "Quá giờ" });
    expect("payload" in (await listItems())[0]!).toBe(false);
  });

  it("mất mạng giữa chừng: dừng, các mục còn lại vẫn pending", async () => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    await putItem(mkItem("b-00000002", "2026-12-10T21:33:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await flushQueue("u1");
    expect((await listItems()).map((i) => i.state)).toEqual(["pending", "pending"]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("401: giữ mục, đánh dấu cần đăng nhập, dừng, không mất dữ liệu", async () => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    await putItem(mkItem("b-00000002", "2026-12-10T21:33:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { code: "UNAUTHENTICATED", error: "Phiên đăng nhập đã hết." })));
    await flushQueue("u1");
    const items = await listItems();
    expect(items.every((i) => i.state === "pending")).toBe(true);
    expect(items.find((i) => i.clientId === "a-00000001")?.authRequired).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("5xx: giữ pending, vẫn thử mục kế, lần sau gửi lại cùng clientId rồi thành công", async () => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    await putItem(mkItem("b-00000002", "2026-12-10T21:33:00+07:00"));
    const seen: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { const p = JSON.parse(init.body as string); seen.push(p.clientId); return p.clientId === "a-00000001" ? json(503, {}) : json(201, { status: "late" }); }));
    await flushQueue("u1");
    let byId = Object.fromEntries((await listItems()).map((i) => [i.clientId, i]));
    expect(byId["a-00000001"]).toMatchObject({ state: "pending" });
    expect(byId["b-00000002"]).toMatchObject({ state: "sent", status: "late" });
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { seen.push(JSON.parse(init.body as string).clientId); return json(200, { status: "on_time" }); }));
    await flushQueue("u1");
    byId = Object.fromEntries((await listItems()).map((i) => [i.clientId, i]));
    expect(byId["a-00000001"]).toMatchObject({ state: "sent", status: "on_time" });
    expect(byId["a-00000001"]!.error).toBeUndefined();
    expect(seen).toEqual(["a-00000001", "b-00000002", "a-00000001"]);
  });

  it.each([[422, "TOO_LATE", "Đã quá thời gian ân hạn."], [409, "SLOT_DONE", "Ô này đã được ghi nhận."], [409, "DUPLICATE_PHOTO", "Ảnh đã được sử dụng"], [400, "INVALID", "Dữ liệu không hợp lệ"]])("%i %s: rejected kèm thông báo server, không gửi lại", async (status, code, error) => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(status, { code, error })));
    await flushQueue("u1");
    expect((await listItems())[0]).toMatchObject({ state: "rejected", error });
    await flushQueue("u1");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  // Review cuối I2: phản hồi không phải của app (captive portal, proxy) không được xóa ảnh
  it.each([
    ["200 text/html (captive portal)", () => new Response("<html><body>Đăng nhập Wi-Fi</body></html>", { status: 200, headers: { "Content-Type": "text/html" } })],
    ["413 không phải JSON (proxy)", () => new Response("Request Entity Too Large", { status: 413, headers: { "Content-Type": "text/html" } })],
    ["429 quá tải", () => json(429, { error: "Too Many Requests" })],
    ["408 hết thời gian", () => new Response("timeout", { status: 408 })],
    ["404 không phải JSON", () => new Response("Not Found", { status: 404 })],
    ["409 JSON không có mã của app", () => json(409, { message: "conflict" })],
  ])("%s: giữ pending kèm ảnh, lần sau gửi lại", async (_label, make) => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => make()));
    await flushQueue("u1");
    const item = (await listItems())[0]!;
    expect(item).toMatchObject({ state: "pending" });
    expect(item.payload?.clientId).toBe("a-00000001");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(201, { status: "on_time" })));
    await flushQueue("u1");
    expect((await listItems())[0]).toMatchObject({ state: "sent", status: "on_time" });
  });

  it.each([[409, "REPORT_LOCKED"], [409, "CLIENT_ID_CONFLICT"], [409, "TOO_LATE"]])("%i %s (mã của app): lỗi cuối, rejected", async (status, code) => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(status, { code, error: "Thông báo server" })));
    await flushQueue("u1");
    expect((await listItems())[0]).toMatchObject({ state: "rejected", error: "Thông báo server" });
  });

  it("OWNER_MISMATCH (409): giữ pending, dừng flush, gửi kèm X-Queue-Owner, báo tải lại trang", async () => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    await putItem(mkItem("b-00000002", "2026-12-10T21:33:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(409, { code: "OWNER_MISMATCH", error: "x" })));
    await flushQueue("u1");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((vi.mocked(fetch).mock.calls[0]![1]!.headers as Record<string, string>)["X-Queue-Owner"]).toBe("u1");
    const items = await listItems();
    expect(items.every((i) => i.state === "pending")).toBe(true);
    expect(items.find((i) => i.clientId === "a-00000001")?.error).toBe("Phiên đăng nhập đã đổi — tải lại trang.");
  });

  it("hai lần flush đồng thời chỉ gửi một lượt", async () => {
    await putItem(mkItem("a-00000001", "2026-12-10T21:32:00+07:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(201, { status: "on_time" })));
    await Promise.all([flushQueue("u1"), flushQueue("u1")]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("sendSubmission", () => {
  const p = mkPayload("c-00000001", "2026-12-10T21:32:00+07:00");
  it("offline: vào hàng đợi, không gọi fetch, giữ nguyên clientId và capturedAt", async () => {
    setOnline(false);
    vi.stubGlobal("fetch", vi.fn());
    expect(await sendSubmission(p, { pointLabel: "Cổng chính", ownerId: "u1" })).toEqual({ kind: "queued" });
    expect(fetch).not.toHaveBeenCalled();
    expect((await listItems())[0]).toMatchObject({ clientId: "c-00000001", capturedAt: p.capturedAt, state: "pending", pointLabel: "Cổng chính" });
  });
  it("fetch lỗi mạng hoặc 5xx: queued", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("x")));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toEqual({ kind: "queued" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(500, {})));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toEqual({ kind: "queued" });
    expect(await listItems()).toHaveLength(1);
  });
  it("200 gửi lại cùng clientId sau khi đã queue: một mục duy nhất, thành sent", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("x")));
    await sendSubmission(p, { pointLabel: "A", ownerId: "u1" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { status: "on_time" })));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toEqual({ kind: "sent", status: "on_time" });
    const items = await listItems();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ state: "sent", status: "on_time" });
  });
  it("OWNER_MISMATCH khi gửi trực tiếp: giữ pending, báo tải lại trang, không từ chối", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(409, { code: "OWNER_MISMATCH", error: "x" })));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toMatchObject({ kind: "rejected", code: "OWNER_MISMATCH", error: "Phiên đăng nhập đã đổi — tải lại trang." });
    expect((await listItems())[0]).toMatchObject({ state: "pending", ownerId: "u1" });
  });
  it("200 text/html (captive portal) khi gửi trực tiếp: queued, không mất ảnh", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html></html>", { status: 200, headers: { "Content-Type": "text/html" } })));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toEqual({ kind: "queued" });
    expect((await listItems())[0]).toMatchObject({ state: "pending", clientId: p.clientId });
  });
  it("4xx nghiệp vụ: trả rejected, không đưa vào hàng đợi", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(422, { code: "TOO_LATE", error: "Đã quá thời gian ân hạn." })));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toMatchObject({ kind: "rejected", code: "TOO_LATE" });
    expect(await listItems()).toHaveLength(0);
  });
  it("401: giữ dữ liệu trong hàng đợi (authRequired) và báo đăng nhập lại", async () => {
    setOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { code: "UNAUTHENTICATED", error: "hết phiên" })));
    const r = await sendSubmission(p, { pointLabel: "A", ownerId: "u1" });
    expect(r).toMatchObject({ kind: "rejected", code: "UNAUTHENTICATED" });
    expect((r as { error: string }).error).toContain("Đăng nhập lại để gửi");
    expect((await listItems())[0]).toMatchObject({ state: "pending", authRequired: true });
  });
});

describe("sendSubmission khi IndexedDB lỗi", () => {
  const p = mkPayload("c-00000009", "2026-12-10T21:32:00+07:00");
  const broken = () => vi.stubGlobal("indexedDB", { open: () => { throw new Error("SecurityError"); } });
  it("gửi thành công nhưng ghi lịch sử lỗi: vẫn trả sent", async () => {
    setOnline(true); broken();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(201, { status: "on_time" })));
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toEqual({ kind: "sent", status: "on_time" });
  });
  it("mất mạng mà không lưu được: rejected STORAGE với thông báo giữ màn hình", async () => {
    setOnline(false); broken();
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toEqual({ kind: "rejected", code: "STORAGE", error: "Không lưu được trên máy. Giữ nguyên màn hình và thử lại khi có mạng." });
  });
  it("indexedDB không tồn tại: không ném lỗi", async () => {
    setOnline(false); vi.stubGlobal("indexedDB", undefined);
    expect(await sendSubmission(p, { pointLabel: "A", ownerId: "u1" })).toMatchObject({ kind: "rejected", code: "STORAGE" });
  });
});

describe("pruneSent", () => {
  it("mục rejected xóa sau 7 ngày, giữ nếu mới hơn", async () => {
    const now = Date.now();
    await putItem(mkItem("tu-choi-cu-1", "2026-12-01T10:00:00+07:00", { state: "rejected", updatedAt: now - 8 * 24 * 3_600_000 }));
    await putItem(mkItem("tu-choi-moi1", "2026-12-09T10:00:00+07:00", { state: "rejected", updatedAt: now - 6 * 24 * 3_600_000 }));
    await pruneSent();
    expect((await listItems()).map((i) => i.clientId)).toEqual(["tu-choi-moi1"]);
  });
  it("xóa mục sent quá hạn, giữ mục pending và sent còn mới", async () => {
    const now = Date.now();
    await putItem(mkItem("cu-00000001", "2026-12-09T10:00:00+07:00", { state: "sent", updatedAt: now - 25 * 3_600_000 }));
    await putItem(mkItem("moi-0000002", "2026-12-10T10:00:00+07:00", { state: "sent", updatedAt: now - 3_600_000 }));
    await putItem(mkItem("cho-0000003", "2026-12-08T10:00:00+07:00", { state: "pending", updatedAt: now - 99 * 3_600_000 }));
    await pruneSent();
    expect((await listItems()).map((i) => i.clientId).sort()).toEqual(["cho-0000003", "moi-0000002"]);
  });
});
