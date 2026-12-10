import type { SubmissionPayload } from "@/lib/domain/submission-schema";
import type { SlotStatus } from "@/lib/domain/types";

export type SendOutcome =
  | { kind: "sent"; status: SlotStatus }
  | { kind: "queued" }
  | { kind: "rejected"; code: string; error: string; fieldErrors?: Record<string, string>; httpStatus?: number };

export async function postSubmission(payload: SubmissionPayload): Promise<SendOutcome | { kind: "network" }> {
  let res: Response;
  try {
    res = await fetch("/api/m/submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  } catch {
    return { kind: "network" };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: SlotStatus; code?: string; error?: string; fieldErrors?: Record<string, string> };
  if (res.ok && body.status) return { kind: "sent", status: body.status };
  return { kind: "rejected", code: body.code ?? `HTTP_${res.status}`, error: body.error ?? "Gửi không thành công.", fieldErrors: body.fieldErrors, httpStatus: res.status };
}

/** Lỗi tạm thời (mạng, 5xx): giữ trong hàng đợi và thử lại. 4xx là lỗi nghiệp vụ/dữ liệu: gửi lại không thay đổi kết quả */
export function isRetryable(r: SendOutcome | { kind: "network" }): boolean {
  return r.kind === "network" || (r.kind === "rejected" && (r.httpStatus ?? 0) >= 500);
}

export function isAuthExpired(r: SendOutcome | { kind: "network" }): boolean {
  return r.kind === "rejected" && r.httpStatus === 401;
}

export async function sendSubmission(payload: SubmissionPayload, meta: { pointLabel: string }): Promise<SendOutcome> {
  const { putItem } = await import("./offline-queue");   // import động: tránh vòng import offline-queue ↔ submission-sender lúc nạp module
  const base = { clientId: payload.clientId, slotId: payload.slotId, pointLabel: meta.pointLabel, capturedAt: payload.capturedAt, payload };
  const queue = (extra: { error?: string; authRequired?: boolean } = {}) => putItem({ ...base, state: "pending", ...extra, updatedAt: Date.now() });
  if (!navigator.onLine) { await queue(); return { kind: "queued" }; }
  const r = await postSubmission(payload);
  if (isRetryable(r)) { await queue(); return { kind: "queued" }; }
  if (r.kind === "sent") { await putItem({ ...base, state: "sent", status: r.status, updatedAt: Date.now() }); return r; }
  if (r.kind === "network") return { kind: "queued" };   // đã xử lý ở isRetryable; thu hẹp kiểu
  if (isAuthExpired(r) && r.kind === "rejected") {
    // Phiên hết hạn: giữ dữ liệu trong hàng đợi, không làm mất lượt chụp
    await queue({ authRequired: true, error: r.error });
    return { ...r, error: "Phiên đăng nhập đã hết. Lượt chụp đã lưu trên máy. Đăng nhập lại để gửi." };
  }
  return r;
}
