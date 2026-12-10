import type { SubmissionPayload } from "@/lib/domain/submission-schema";
import type { SlotStatus } from "@/lib/domain/types";
import { isAuthExpired, isRetryable, postSubmission } from "./submission-sender";

export interface QueueItem {
  clientId: string; slotId: string; pointLabel: string; capturedAt: string; payload: SubmissionPayload;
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

export async function pruneSent(maxAgeMs = 24 * 3_600_000): Promise<void> {
  const cutoff = Date.now() - maxAgeMs;
  for (const it of await listItems()) if (it.state === "sent" && it.updatedAt < cutoff) await run("readwrite", (s) => s.delete(it.clientId));
}

let flushing: Promise<void> | null = null;

/**
 * Gửi lần lượt các mục `pending`, cũ nhất trước. Mỗi mục gửi lại đúng payload (đúng clientId, capturedAt lúc chụp) nên server xử lý idempotent.
 * - 2xx: `sent`. 4xx nghiệp vụ/dữ liệu: `rejected` kèm thông báo server, không thử lại.
 * - Mạng đứt: dừng. 401: giữ mục, đánh dấu cần đăng nhập, dừng. 5xx: giữ `pending`, thử mục kế, lần sau gửi lại.
 */
export function flushQueue(): Promise<void> {
  flushing ??= (async () => {
    try {
      const pending = (await listItems()).filter((i) => i.state === "pending").sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
      for (const item of pending) {
        const r = await postSubmission(item.payload);
        if (r.kind === "network") break;
        if (isAuthExpired(r) && r.kind === "rejected") {
          await putItem({ ...item, authRequired: true, error: r.error, updatedAt: Date.now() });
          break;
        }
        if (isRetryable(r) && r.kind === "rejected") {
          await putItem({ ...item, authRequired: undefined, error: "Máy chủ chưa nhận được lượt chụp, sẽ tự thử lại.", updatedAt: Date.now() });
          continue;
        }
        const { authRequired: _a, error: _e, ...rest } = item; void _a; void _e;
        await putItem(r.kind === "sent"
          ? { ...rest, state: "sent", status: r.status, updatedAt: Date.now() }
          : { ...rest, state: "rejected", error: r.kind === "rejected" ? r.error : "Gửi không thành công.", updatedAt: Date.now() });
      }
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

export function subscribe(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
