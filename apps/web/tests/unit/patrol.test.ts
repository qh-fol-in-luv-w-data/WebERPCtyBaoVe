import { describe, expect, it } from "vitest";
import { classifyCapture, computeSlotStatus, generateSlots, summarizeStatuses } from "@/lib/domain/patrol";
import type { PatrolSchedule, PatrolSubmission } from "@/lib/domain/types";

const night: PatrolSchedule = {
  id: "sch1", projectId: "p1", siteId: "s1", patrolPointId: "pt1", checklistTemplateId: "ck1",
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6], windowStart: "22:00", windowEnd: "06:00",
  intervalMinutes: 60, graceMinutes: 10, minPhotos: 1, effectiveFrom: "2026-01-01", effectiveTo: null,
};
const sub = (over: Partial<PatrolSubmission>): PatrolSubmission => ({
  id: "sub1", slotId: "x", employeeId: "e1", capturedAtDevice: "", receivedAtServer: "2026-12-10T22:40:00+07:00",
  overallResult: "safe", note: null, photoHashes: ["h"], photoUrls: ["u"], answers: [], nearDuplicate: false, ...over,
});

describe("generateSlots", () => {
  it("ca đêm 22:00–06:00 mỗi 60 phút sinh 8 ô, ô cuối sang ngày hôm sau", () => {
    const slots = generateSlots(night, "2026-12-10");
    expect(slots).toHaveLength(8);
    expect(slots[0]).toMatchObject({ id: "sch1:2026-12-10:0", opensAt: "2026-12-10T22:00:00+07:00", dueAt: "2026-12-10T23:00:00+07:00", graceUntil: "2026-12-10T23:10:00+07:00", slotDate: "2026-12-10" });
    expect(slots[7]!.dueAt).toBe("2026-12-11T06:00:00+07:00");
  });
  it("ca ngày 06:00–22:00 mỗi 120 phút sinh 8 ô", () => {
    expect(generateSlots({ ...night, windowStart: "06:00", windowEnd: "22:00", intervalMinutes: 120 }, "2026-12-10")).toHaveLength(8);
  });
  it("bỏ ngày không thuộc daysOfWeek (10/12/2026 là thứ Năm = 4)", () => {
    expect(generateSlots({ ...night, daysOfWeek: [1, 2, 3] }, "2026-12-10")).toEqual([]);
  });
  // Review cuối I4: không sinh ô hồi tố cho ngày trước khi lịch được tạo, kể cả ô đã đến hạn trước giờ tạo trong ngày tạo
  it("bỏ ngày trước ngày tạo lịch và ô đến hạn trước giờ tạo", () => {
    const created = { ...night, createdAt: "2026-12-10T23:30:00+07:00" };
    expect(generateSlots(created, "2026-12-09")).toEqual([]);
    const today = generateSlots(created, "2026-12-10");
    expect(today.map((s) => s.opensAt)).toEqual(generateSlots(night, "2026-12-10").slice(1).map((s) => s.opensAt));
    expect(generateSlots(created, "2026-12-11")).toHaveLength(8);
    expect(generateSlots(night, "2026-12-09")).toHaveLength(8);   // lịch seed (không có createdAt) coi như tạo từ đầu
  });
  // Review cuối S3: chu kỳ ≤ 0 (hoặc không phải số) không được lặp vô hạn
  it.each([0, -15, Number.NaN])("chu kỳ %s phút → không sinh ô, không treo", (intervalMinutes) => {
    expect(generateSlots({ ...night, intervalMinutes }, "2026-12-10")).toEqual([]);
  });
  it("bỏ ngày ngoài hiệu lực", () => {
    expect(generateSlots({ ...night, effectiveFrom: "2026-12-11" }, "2026-12-10")).toEqual([]);
    expect(generateSlots({ ...night, effectiveTo: "2026-12-09" }, "2026-12-10")).toEqual([]);
  });
  it("khoảng không chia hết: ô cuối không vượt windowEnd", () => {
    const slots = generateSlots({ ...night, windowStart: "08:00", windowEnd: "10:30", intervalMinutes: 60 }, "2026-12-10");
    expect(slots).toHaveLength(2);
  });
});

describe("classifyCapture", () => {
  const slot = generateSlots(night, "2026-12-10")[0]!; // mở 22:00, hạn 23:00, ân hạn 23:10
  it.each([
    ["2026-12-10T21:59:00+07:00", "too_early"],
    ["2026-12-10T22:00:00+07:00", "on_time"],
    ["2026-12-10T23:00:00+07:00", "on_time"],
    ["2026-12-10T23:05:00+07:00", "late"],
    ["2026-12-10T23:10:00+07:00", "late"],
    ["2026-12-10T23:10:01+07:00", "too_late"],
  ])("%s → %s", (at, expected) => {
    expect(classifyCapture(slot, new Date(at))).toBe(expected);
  });
});

describe("computeSlotStatus", () => {
  const slot = generateSlots(night, "2026-12-10")[0]!;
  it("chưa tới hạn ân hạn và chưa nộp → chưa tới giờ", () => {
    expect(computeSlotStatus(slot, undefined, new Date("2026-12-10T22:30:00+07:00"))).toBe("upcoming");
  });
  it("quá ân hạn chưa nộp → bỏ sót", () => {
    expect(computeSlotStatus(slot, undefined, new Date("2026-12-10T23:10:01+07:00"))).toBe("missed");
  });
  it("nộp trong cửa sổ → đúng giờ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T22:40:00+07:00" }), new Date("2026-12-10T22:41:00+07:00"))).toBe("on_time");
  });
  it("nộp trong ân hạn → trễ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T23:04:00+07:00" }), new Date("2026-12-11T01:00:00+07:00"))).toBe("late");
  });
  it("kết quả không an toàn ưu tiên hơn đúng giờ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T22:40:00+07:00", overallResult: "unsafe" }), new Date("2026-12-10T22:41:00+07:00"))).toBe("unsafe");
  });
  it("chưa tới server → chờ đồng bộ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T22:40:00+07:00", receivedAtServer: null }), new Date("2026-12-10T22:41:00+07:00"))).toBe("pending_sync");
  });
});

describe("summarizeStatuses", () => {
  it("đếm và tính % tuân thủ trên các ô đã tới hạn", () => {
    const s = summarizeStatuses(["on_time", "on_time", "on_time", "late", "missed", "upcoming", "pending_sync", "unsafe"]);
    expect(s).toMatchObject({ total: 8, on_time: 3, late: 1, missed: 1, unsafe: 1, upcoming: 1, pending_sync: 1 });
    expect(s.compliancePct).toBe(50);
  });
  it("không có ô tới hạn → null", () => {
    expect(summarizeStatuses(["upcoming"]).compliancePct).toBeNull();
  });
});
