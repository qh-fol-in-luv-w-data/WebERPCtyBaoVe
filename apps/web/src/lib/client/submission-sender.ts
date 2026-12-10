import { isSubmitErrorCode, type SubmissionPayload } from "@/lib/domain/submission-schema";
import { OWNER_MISMATCH, OWNER_MISMATCH_MESSAGE } from "./owner-mismatch";
import type { SlotStatus } from "@/lib/domain/types";

export type SendOutcome =
  | { kind: "sent"; status: SlotStatus }
  | { kind: "queued" }
  | { kind: "rejected"; code: string; error: string; fieldErrors?: Record<string, string>; httpStatus?: number };

export async function postSubmission(payload: SubmissionPayload, ownerId?: string): Promise<SendOutcome | { kind: "network" }> {
  let res: Response;
  try {
    res = await fetch("/api/m/submissions", { method: "POST", headers: { "Content-Type": "application/json", ...(ownerId ? { "X-Queue-Owner": ownerId } : {}) }, body: JSON.stringify(payload) });
  } catch {
    return { kind: "network" };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: SlotStatus; code?: string; error?: string; fieldErrors?: Record<string, string> };
  if (res.ok && body.status) return { kind: "sent", status: body.status };
  return { kind: "rejected", code: body.code ?? `HTTP_${res.status}`, error: body.error ?? "Gửi không thành công.", fieldErrors: body.fieldErrors, httpStatus: res.status };
}

/**
 * Lỗi tạm thời: giữ trong hàng đợi và thử lại. Chỉ coi là lỗi cuối (bỏ ảnh) khi chính API của app trả JSON có `code`
 * thuộc SubmitErrorCode. Mạng đứt, 5xx, 408, 429, phản hồi không đọc được hoặc không có mã của app (trang đăng nhập
 * Wi-Fi trả 200 HTML, proxy trả 413/404...) đều giữ `pending`. 401 và OWNER_MISMATCH xử lý riêng.
 */
export function isRetryable(r: SendOutcome | { kind: "network" }): boolean {
  if (r.kind === "network") return true;
  if (r.kind !== "rejected" || r.httpStatus === 401 || r.code === OWNER_MISMATCH) return false;
  const status = r.httpStatus ?? 0;
  return status >= 500 || status === 408 || status === 429 || !isSubmitErrorCode(r.code);
}

export function isAuthExpired(r: SendOutcome | { kind: "network" }): boolean {
  return r.kind === "rejected" && r.httpStatus === 401;
}

export function isOwnerMismatch(r: SendOutcome | { kind: "network" }): boolean {
  return r.kind === "rejected" && r.code === OWNER_MISMATCH;
}

export const STORAGE_ERROR = "Không lưu được trên máy. Giữ nguyên màn hình và thử lại khi có mạng.";

export async function sendSubmission(payload: SubmissionPayload, meta: { pointLabel: string; ownerId: string }): Promise<SendOutcome> {
  const base = { clientId: payload.clientId, slotId: payload.slotId, pointLabel: meta.pointLabel, capturedAt: payload.capturedAt, ownerId: meta.ownerId };
  // Lưu hàng đợi: false nếu IndexedDB không dùng được (chế độ riêng tư, hết dung lượng...)
  const queue = async (extra: { error?: string; authRequired?: boolean } = {}): Promise<boolean> => {
    try {
      const { putItem } = await import("./offline-queue");   // import động: tránh vòng import offline-queue ↔ submission-sender lúc nạp module
      await putItem({ ...base, payload, state: "pending", ...extra, updatedAt: Date.now() });
      return true;
    } catch { return false; }
  };
  const storageFailed: SendOutcome = { kind: "rejected", code: "STORAGE", error: STORAGE_ERROR };
  if (!navigator.onLine) return (await queue()) ? { kind: "queued" } : storageFailed;
  const r = await postSubmission(payload, meta.ownerId);
  if (r.kind === "network" || isRetryable(r)) return (await queue()) ? { kind: "queued" } : storageFailed;
  if (r.kind === "sent") {
    // Ghi lịch sử là phụ: server đã nhận thì luôn trả sent dù IndexedDB lỗi
    try { const { putItem } = await import("./offline-queue"); await putItem({ ...base, state: "sent", status: r.status, updatedAt: Date.now() }); } catch { /* bỏ qua */ }
    return r;
  }
  if (isOwnerMismatch(r) && r.kind === "rejected") {
    // Phiên đã đổi sang tài khoản khác: giữ mục pending (của tài khoản này), không gửi, không từ chối
    if (!(await queue({ error: OWNER_MISMATCH_MESSAGE }))) return storageFailed;
    return { ...r, error: OWNER_MISMATCH_MESSAGE };
  }
  if (isAuthExpired(r) && r.kind === "rejected") {
    // Phiên hết hạn: giữ dữ liệu trong hàng đợi, không làm mất lượt chụp
    if (!(await queue({ authRequired: true, error: r.error }))) return storageFailed;
    return { ...r, error: "Phiên đăng nhập đã hết. Lượt chụp đã lưu trên máy. Đăng nhập lại để gửi." };
  }
  return r;
}
