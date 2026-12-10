import { vi } from "vitest";
/** IndexedDB tối giản trong bộ nhớ (store có keyPath) đủ cho offline-queue; E2E kiểm IndexedDB thật */
type Req<T> = { result?: T; error?: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void };

export function installFakeIndexedDb() {
  const stores = new Map<string, Map<string, unknown>>();
  const factory = {
    open(): Req<unknown> {
      const req: Req<unknown> = {};
      const db = {
        createObjectStore: (name: string) => { stores.set(name, new Map()); },
        close: () => undefined,
        transaction: (name: string) => {
          const tx: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; objectStore: () => unknown } = {
            objectStore: () => ({
              put: (v: { clientId: string }) => done(() => { stores.get(name)!.set(v.clientId, structuredClone(v)); return v.clientId; }),
              getAll: () => done(() => [...stores.get(name)!.values()].map((v) => structuredClone(v))),
              delete: (k: string) => done(() => { stores.get(name)!.delete(k); return undefined; }),
            }),
          };
          const done = (fn: () => unknown) => {
            const r: Req<unknown> = {};
            queueMicrotask(() => { r.result = fn(); r.onsuccess?.(); setTimeout(() => tx.oncomplete?.(), 0); });
            return r;
          };
          return tx;
        },
      };
      req.result = db;
      setTimeout(() => {
        if (!stores.has("hang-doi")) req.onupgradeneeded?.();
        req.onsuccess?.();
      }, 0);
      return req;
    },
  };
  vi.stubGlobal("indexedDB", factory);
  return stores;
}
