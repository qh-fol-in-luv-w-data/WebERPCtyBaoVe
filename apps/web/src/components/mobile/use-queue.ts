"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueueOwner } from "./queue-owner";
import { flushQueue, listItems, pruneSent, subscribe, type QueueItem } from "@/lib/client/offline-queue";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb); window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};

/** Chỉ chạm IndexedDB / navigator sau khi mount (tránh lệch hydration) */
export function useQueue() {
  const ownerId = useQueueOwner();
  const [all, setItems] = useState<QueueItem[]>([]);
  // Máy chủ và lần render hydrate đầu luôn coi là online; giá trị thật đọc sau mount
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    let alive = true;
    // Luôn đặt ready (kể cả khi IndexedDB lỗi) để UI không kẹt; storageError báo bộ nhớ không dùng được
    const load = () => {
      listItems()
        .then((x) => { if (alive) { setItems(x); setStorageError(false); } })
        .catch(() => { if (alive) { setItems([]); setStorageError(true); } })
        .finally(() => { if (alive) setReady(true); });
    };
    const goOnline = () => { void flushQueue(ownerId).catch(() => undefined); };
    void pruneSent().catch(() => undefined).finally(load);
    if (navigator.onLine) void flushQueue(ownerId).catch(() => undefined);
    const unsubscribe = subscribe(load);
    window.addEventListener("online", goOnline);
    const timer = setInterval(() => { if (navigator.onLine) void flushQueue(ownerId).catch(() => undefined); }, 30_000);
    return () => { alive = false; unsubscribe(); window.removeEventListener("online", goOnline); clearInterval(timer); };
  }, [ownerId]);
  // Chỉ thấy và gửi mục của mình; mục tài khoản khác chỉ đếm, không lộ nội dung
  const items = all.filter((i) => i.ownerId === ownerId);
  const otherPending = all.filter((i) => i.ownerId !== ownerId && i.state === "pending").length;
  return { items, online, ready, storageError, pending: items.filter((i) => i.state === "pending").length, otherPending };
}
