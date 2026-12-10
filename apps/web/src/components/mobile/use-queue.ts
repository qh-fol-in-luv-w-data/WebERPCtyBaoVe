"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { flushQueue, listItems, pruneSent, subscribe, type QueueItem } from "@/lib/client/offline-queue";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb); window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};

/** Chỉ chạm IndexedDB / navigator sau khi mount (tránh lệch hydration) */
export function useQueue() {
  const [items, setItems] = useState<QueueItem[]>([]);
  // Máy chủ và lần render hydrate đầu luôn coi là online; giá trị thật đọc sau mount
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => { listItems().then((x) => { if (alive) { setItems(x); setReady(true); } }).catch(() => undefined); };
    const goOnline = () => { void flushQueue().catch(() => undefined); };
    void pruneSent().catch(() => undefined).finally(load);
    if (navigator.onLine) void flushQueue().catch(() => undefined);
    const unsubscribe = subscribe(load);
    window.addEventListener("online", goOnline);
    const timer = setInterval(() => { if (navigator.onLine) void flushQueue().catch(() => undefined); }, 30_000);
    return () => { alive = false; unsubscribe(); window.removeEventListener("online", goOnline); clearInterval(timer); };
  }, []);
  return { items, online, ready, pending: items.filter((i) => i.state === "pending").length };
}
