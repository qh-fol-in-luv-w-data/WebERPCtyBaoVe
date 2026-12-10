// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QueueOwnerProvider } from "@/components/mobile/queue-owner";
import { useQueue } from "@/components/mobile/use-queue";

vi.mock("@/lib/client/offline-queue", () => ({
  listItems: vi.fn().mockRejectedValue(new Error("SecurityError")),
  pruneSent: vi.fn().mockRejectedValue(new Error("SecurityError")),
  flushQueue: vi.fn().mockRejectedValue(new Error("SecurityError")),
  subscribe: () => () => undefined,
}));

describe("useQueue khi IndexedDB lỗi", () => {
  it("ready vẫn thành true và storageError được đặt; không có mục nào", async () => {
    const { result } = renderHook(() => useQueue(), { wrapper: ({ children }) => <QueueOwnerProvider ownerId="u1">{children}</QueueOwnerProvider> });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.storageError).toBe(true);
    expect(result.current.items).toEqual([]);
    expect(result.current.pending).toBe(0);
  });
});
