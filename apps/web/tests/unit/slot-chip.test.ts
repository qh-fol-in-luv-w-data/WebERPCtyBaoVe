import { describe, expect, it } from "vitest";
import { slotChip } from "@/app/m/(app)/slot-chip";

// Ruling 15-18: Hôm nay và Tuần tra lấy nhãn + tone từ một helper; vòng nét đứt pending-sync chỉ cho "Chờ gửi"
const dueAt = "2026-12-10T22:00:00+07:00";
const before = Date.parse("2026-12-10T21:32:00+07:00");
const inGrace = Date.parse("2026-12-10T22:05:00+07:00");

describe("slotChip", () => {
  it("ô đang mở trước hạn → 'Đang mở', tone late", () => {
    expect(slotChip({ state: "open", status: "upcoming", dueAt }, before)).toEqual({ label: "Đang mở", tone: "late" });
  });
  it("ô đang mở đã quá hạn, còn ân hạn → 'Quá giờ – còn ân hạn', tone late", () => {
    expect(slotChip({ state: "open", status: "upcoming", dueAt }, inGrace)).toEqual({ label: "Quá giờ – còn ân hạn", tone: "late" });
  });
  it("ô đã vào hàng đợi → 'Chờ gửi', tone pending-sync", () => {
    expect(slotChip({ state: "queued", status: "upcoming", dueAt }, before)).toEqual({ label: "Chờ gửi", tone: "pending-sync" });
  });
  it("chỉ 'Chờ gửi' dùng pending-sync", () => {
    for (const state of ["open", "upcoming"] as const) {
      for (const now of [before, inGrace]) expect(slotChip({ state, status: "upcoming", dueAt }, now).tone).not.toBe("pending-sync");
    }
  });
  it("ô đã chụp / bỏ sót lấy theo trạng thái; ô chưa tới giờ → upcoming", () => {
    expect(slotChip({ state: "done", status: "on_time", dueAt }, before)).toEqual({ label: "Đúng giờ", tone: "on-time" });
    expect(slotChip({ state: "missed", status: "missed", dueAt }, before)).toEqual({ label: "Bỏ sót", tone: "missed" });
    expect(slotChip({ state: "upcoming", status: "upcoming", dueAt }, before)).toEqual({ label: "Chưa tới giờ", tone: "upcoming" });
  });
});
