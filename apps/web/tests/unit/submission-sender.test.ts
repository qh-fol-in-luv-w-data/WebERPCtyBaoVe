import { afterEach, describe, expect, it, vi } from "vitest";
import { postSubmission, sendSubmission } from "@/lib/client/submission-sender";
import type { SubmissionPayload } from "@/lib/domain/submission-schema";

const payload = { clientId: "c1", slotId: "s1", capturedAt: "2026-12-10T21:32:00+07:00", photos: [], answers: [] } as unknown as SubmissionPayload;
const reply = (status: number, body: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

afterEach(() => vi.unstubAllGlobals());

describe("postSubmission", () => {
  it("201 hoặc 200 (gửi lại cùng clientId) → sent kèm trạng thái", async () => {
    for (const code of [201, 200]) {
      vi.stubGlobal("fetch", reply(code, { status: "on_time" }));
      expect(await postSubmission(payload)).toEqual({ kind: "sent", status: "on_time" });
    }
  });
  it("lỗi từ API → rejected giữ mã, thông báo và lỗi theo trường", async () => {
    vi.stubGlobal("fetch", reply(409, { code: "DUPLICATE_PHOTO", error: "Ảnh đã được sử dụng", fieldErrors: { photos: "Ảnh đã được sử dụng" } }));
    expect(await postSubmission(payload)).toEqual({ kind: "rejected", code: "DUPLICATE_PHOTO", error: "Ảnh đã được sử dụng", fieldErrors: { photos: "Ảnh đã được sử dụng" } });
  });
  it("thân phản hồi không phải JSON → rejected mã HTTP_<status>", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 502 })));
    expect(await postSubmission(payload)).toMatchObject({ kind: "rejected", code: "HTTP_502" });
  });
  it("mất mạng → network; sendSubmission đổi thành rejected NETWORK", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    expect(await postSubmission(payload)).toEqual({ kind: "network" });
    expect(await sendSubmission(payload, { pointLabel: "x" })).toMatchObject({ kind: "rejected", code: "NETWORK" });
  });
});
