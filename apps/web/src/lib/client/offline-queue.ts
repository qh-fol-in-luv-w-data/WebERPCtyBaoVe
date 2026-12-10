import type { SubmissionPayload } from "@/lib/domain/submission-schema";
import type { SlotStatus } from "@/lib/domain/types";
import { OWNER_MISMATCH_MESSAGE } from "./owner-mismatch";
import { isAuthExpired, isOwnerMismatch, isRetryable, postSubmission } from "./submission-sender";

export interface QueueItem {
  clientId: string; slotId: string; pointLabel: string; capturedAt: string;
  /** Tài khoản đã chụp (id từ phiên server lúc xếp hàng). Chỉ chủ sở hữu mới được gửi/xem mục này */
  ownerId: string;
  /** Chỉ có khi `pending`; mục `sent`/`rejected` bỏ payload (ảnh) để không phình IndexedDB */
  payload?: SubmissionPayload;
  state: "pending" | "sent" | "rejected"; status?: SlotStatus; error?: string; updatedAt: number;
  /** Phiên đăng nhập hết hạn khi gửi: giữ nguyên mục, chờ đăng nhập lại */
  authRequired?: boolean;
}

const DB_NAME = "weberp-m";
const STORE = "hang-doi";
const EVENT = "weberp:hang-doi";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "clientId" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error ?? req.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

const notify = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT)); };

export async function putItem(item: QueueItem): Promise<void> {
  await run("readwrite", (s) => s.put(item));
  notify();
}

/** Mới nhất trước (theo giờ chụp) */
export async function listItems(): Promise<QueueItem[]> {
  const items = await run<QueueItem[]>("readonly", (s) => s.getAll());
  return items.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
}

/** Xóa mục `sent` quá 24 giờ và mục `rejected` quá 7 ngày; mục `pending` không bao giờ bị xóa */
export async function pruneSent(maxAgeMs = 24 * 3_600_000, maxRejectedAgeMs = 7 * 24 * 3_600_000): Promise<void> {
  const now = Date.now();
  for (const it of await listItems()) {
    const expired = (it.state === "sent" && it.updatedAt < now - maxAgeMs) || (it.state === "rejected" && it.updatedAt < now - maxRejectedAgeMs);
    if (expired) await run("readwrite", (s) => s.delete(it.clientId));
  }
}

/** Bỏ payload (ảnh) khi mục đã có kết quả cuối */
function stripPayload(item: QueueItem): Omit<QueueItem, "payload"> {
  const { payload: _p, ...rest } = item; void _p;
  return rest;
}

const flushing = new Map<string, Promise<void>>();   // mỗi tài khoản một lượt flush

/**
 * Gửi lần lượt các mục `pending` của `ownerId`, cũ nhất trước; mục của tài khoản khác giữ nguyên (không gửi, không từ chối). Mỗi mục gửi lại đúng payload (đúng clientId, capturedAt lúc chụp) nên server xử lý idempotent.
 * - 2xx có trạng thái ô: `sent`. Lỗi nghiệp vụ có mã của app (SubmitErrorCode): `rejected` kèm thông báo server, không thử lại.
 * - Mạng đứt: dừng. 401: giữ mục, đánh dấu cần đăng nhập, dừng. 5xx/408/429/phản hồi không phải của app (không JSON,
 *   không có mã): giữ `pending`, thử mục kế, lần sau gửi lại (xem isRetryable).
 */
export function flushQueue(ownerId: string): Promise<void> {
  const running = flushing.get(ownerId);
  if (running) return running;
  const job = (async () => {
    try {
      const pending = (await listItems()).filter((i) => i.state === "pending" && i.ownerId === ownerId && i.payload).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
      for (const item of pending) {
        const r = await postSubmission(item.payload!, ownerId);
        if (r.kind === "network") break;
        if (isOwnerMismatch(r)) {
          // Phiên đã đổi: giữ pending, dừng flush, báo tải lại trang
          await putItem({ ...item, error: OWNER_MISMATCH_MESSAGE, updatedAt: Date.now() });
          break;
        }
        if (isAuthExpired(r) && r.kind === "rejected") {
          await putItem({ ...item, authRequired: true, error: r.error, updatedAt: Date.now() });
          break;
        }
        if (isRetryable(r) && r.kind === "rejected") {
          await putItem({ ...item, authRequired: undefined, error: "Máy chủ chưa nhận được lượt chụp, sẽ tự thử lại.", updatedAt: Date.now() });
          continue;
        }
        const { authRequired: _a, error: _e, ...rest } = stripPayload(item) as QueueItem; void _a; void _e;
        await putItem(r.kind === "sent"
          ? { ...rest, state: "sent", status: r.status, updatedAt: Date.now() }
          : { ...rest, state: "rejected", error: r.kind === "rejected" ? r.error : "Gửi không thành công.", updatedAt: Date.now() });
      }
    } finally {
      flushing.delete(ownerId);
    }
  })();
  flushing.set(ownerId, job);
  return job;
}

export function subscribe(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
