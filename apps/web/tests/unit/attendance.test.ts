import { describe, expect, it } from "vitest";
import { attendanceExceptions, splitMinutes } from "@/lib/domain/attendance";

const t = (iso: string) => new Date(iso);
const none = new Set<string>();

describe("tách phút công (Q-C1…Q-C3)", () => {
  it("ca ngày đúng giờ: vào sớm không được tính thêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T05:50:00+07:00"), checkOut: t("2026-12-08T14:00:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 480, night: 0, overtime: 0, holiday: 0 });
    expect(r.lateMinutes).toBe(0);
  });
  it("ca đêm 22:00–06:00 là giờ đêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T22:00:00+07:00"), checkOut: t("2026-12-09T06:00:00+07:00"), plannedStart: t("2026-12-08T22:00:00+07:00"), plannedEnd: t("2026-12-09T06:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 0, night: 480, overtime: 0, holiday: 0 });
  });
  it("ca 12 tiếng 18:00–06:00: vào trễ 7 phút, ra muộn 30 phút", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T18:07:00+07:00"), checkOut: t("2026-12-09T06:30:00+07:00"), plannedStart: t("2026-12-08T18:00:00+07:00"), plannedEnd: t("2026-12-09T06:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 233, night: 480, overtime: 30, holiday: 0 });
    expect(r.lateMinutes).toBe(7);
    expect(attendanceExceptions({ checkOutAt: t("2026-12-09T06:30:00+07:00"), hasShift: true, plannedEnd: t("2026-12-09T06:00:00+07:00"), lateMinutes: 7, earlyLeaveMinutes: 0, overtimeMinutes: 30 }, t("2026-12-09T07:00:00+07:00"))).toEqual(["late", "overtime"]);
  });
  it("giờ rơi vào ngày lễ tính là giờ lễ, kể cả ca qua đêm", () => {
    const tet = new Set(["2027-01-01"]);
    const r = splitMinutes({ checkIn: t("2026-12-31T22:00:00+07:00"), checkOut: t("2027-01-01T06:00:00+07:00"), plannedStart: t("2026-12-31T22:00:00+07:00"), plannedEnd: t("2027-01-01T06:00:00+07:00"), breakMinutes: 0, holidays: tet });
    expect(r.minutes).toEqual({ regular: 0, night: 120, overtime: 0, holiday: 360 });
  });
  it("không gắn ca: quá 8 giờ là làm thêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T08:00:00+07:00"), checkOut: t("2026-12-08T18:30:00+07:00"), plannedStart: null, plannedEnd: null, breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 480, night: 0, overtime: 150, holiday: 0 });
  });
  it("giờ nghỉ giữa ca trừ vào giờ thường", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-08T14:00:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 60, holidays: none });
    expect(r.minutes.regular).toBe(420);
    expect(r.workedMinutes).toBe(420);
  });
  it("về sớm được ghi nhận", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-08T13:40:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.earlyLeaveMinutes).toBe(20);
  });
  it("từ chối giờ ra trước giờ vào và bản ghi quá 16 giờ", () => {
    const base = { plannedStart: null, plannedEnd: null, breakMinutes: 0, holidays: none };
    expect(() => splitMinutes({ ...base, checkIn: t("2026-12-08T10:00:00+07:00"), checkOut: t("2026-12-08T09:00:00+07:00") })).toThrow("Giờ ra phải sau giờ vào");
    expect(() => splitMinutes({ ...base, checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-09T06:00:00+07:00") })).toThrow("16 giờ");
  });
  it("thiếu giờ ra sau 2 giờ kể từ hết ca là ngoại lệ", () => {
    const x = { checkOutAt: null, hasShift: true, plannedEnd: t("2026-12-08T14:00:00+07:00"), lateMinutes: 0, earlyLeaveMinutes: 0, overtimeMinutes: 0 };
    expect(attendanceExceptions(x, t("2026-12-08T15:59:00+07:00"))).toEqual([]);
    expect(attendanceExceptions(x, t("2026-12-08T16:01:00+07:00"))).toEqual(["missing_checkout"]);
  });
});
