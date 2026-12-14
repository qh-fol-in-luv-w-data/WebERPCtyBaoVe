import { describe, expect, it } from "vitest";
import { monthKey, weekStartOf } from "@/lib/domain/time";
import { lateDays, weekEnd, weekLabel, weeklyDueAt, weeklyOpensAt, weeklyState } from "@/lib/domain/weekly-report";

const at = (iso: string) => new Date(iso);

describe("tuần báo cáo (Q1, Q2)", () => {
  it("tuần bắt đầu thứ Hai, Chủ nhật thuộc tuần trước đó", () => {
    expect(weekStartOf("2026-12-10")).toBe("2026-12-07");
    expect(weekStartOf("2026-12-07")).toBe("2026-12-07");
    expect(weekStartOf("2026-12-13")).toBe("2026-12-07");
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
    expect(weekEnd("2026-12-07")).toBe("2026-12-13");
    expect(monthKey("2026-12-10")).toBe("2026-12");
  });
  it("nhãn tuần ghi năm ở ngày cuối", () => {
    expect(weekLabel("2026-11-30")).toBe("30/11 – 06/12/2026");
  });
  it("mở nộp từ thứ Sáu 00:00, hạn 12:00 thứ Hai tuần sau", () => {
    expect(weeklyOpensAt("2026-12-07").getTime()).toBe(at("2026-12-11T00:00:00+07:00").getTime());
    expect(weeklyDueAt("2026-12-07").getTime()).toBe(at("2026-12-14T12:00:00+07:00").getTime());
  });
  it("trạng thái tính theo giờ và báo cáo", () => {
    const w = "2026-12-07";
    expect(weeklyState(null, w, at("2026-12-10T21:30:00+07:00"))).toBe("not_open");
    expect(weeklyState(null, w, at("2026-12-11T00:00:00+07:00"))).toBe("not_started");
    expect(weeklyState({ status: "draft", returnedAt: null }, w, at("2026-12-12T08:00:00+07:00"))).toBe("draft");
    expect(weeklyState(null, w, at("2026-12-14T12:00:00+07:00"))).toBe("not_started");
    expect(weeklyState(null, w, at("2026-12-14T12:00:01+07:00"))).toBe("overdue");
    expect(weeklyState({ status: "draft", returnedAt: null }, w, at("2026-12-15T08:00:00+07:00"))).toBe("overdue");
    expect(weeklyState({ status: "draft", returnedAt: "2026-12-14T15:00:00+07:00" }, w, at("2026-12-15T08:00:00+07:00"))).toBe("returned"); // đã nộp đúng hạn rồi bị trả: không phải quá hạn
    expect(weeklyState({ status: "submitted", returnedAt: null }, w, at("2026-12-20T08:00:00+07:00"))).toBe("submitted");
    expect(weeklyState({ status: "reviewed", returnedAt: null }, w, at("2026-12-20T08:00:00+07:00"))).toBe("reviewed");
  });
  it("số ngày nộp trễ làm tròn lên, đúng hạn là 0", () => {
    expect(lateDays("2026-12-14T11:00:00+07:00", "2026-12-07")).toBe(0);
    expect(lateDays("2026-12-14T12:30:00+07:00", "2026-12-07")).toBe(1);
    expect(lateDays("2026-12-16T13:00:00+07:00", "2026-12-07")).toBe(3);
  });
});
