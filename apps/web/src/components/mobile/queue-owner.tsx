"use client";
import { createContext, useContext } from "react";

const OwnerContext = createContext<string | null>(null);

/** Layout server truyền id tài khoản đang đăng nhập xuống (prop serializable), client không đọc cookie */
export function QueueOwnerProvider({ ownerId, children }: { ownerId: string; children: React.ReactNode }) {
  return <OwnerContext.Provider value={ownerId}>{children}</OwnerContext.Provider>;
}

export function useQueueOwner(): string {
  const id = useContext(OwnerContext);
  if (!id) throw new Error("useQueueOwner phải nằm trong QueueOwnerProvider");
  return id;
}
