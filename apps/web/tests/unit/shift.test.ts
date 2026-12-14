import { describe, expect, it } from "vitest";
import { canPublish, rankReplacements, replacementOverdue, rosterIssues, shiftWindow, type PlannedShift, type RosterCheckInput } from "@/lib/domain/shift";
import { addDays } from "@/lib/domain/time";

const W = "2026-12-14"; // thứ Hai
const CA = { "ca-s": { startTime: "06:00", endTime: "14:00", isOvernight: false }, "ca-c": { startTime: "14:00", endTime: "22:00", isOvernight: false }, "ca-d": { startTime: "22:00", endTime: "06:00", isOvernight: true }, "ca-12": { startTime: "18:00", endTime: "06:00", isOvernight: true } } as const;
let n = 0;
const sh = (emp: string, date: string, tpl: keyof typeof CA, siteId = "s-01"): PlannedShift => ({ id: `x${++n}`, employeeId: emp, siteId, shiftDate: date, templateId: tpl, breakMinutes: 0, ...shiftWindow(CA[tpl], date) });
const base = (shifts: PlannedShift[], over: Partial<RosterCheckInput> = {}): RosterCheckInput => ({
  weekStart: W, siteId: "s-01", shifts, requirements: [], leaves: [],
  certExpiry: new Map([["e-1", "2029-01-01"], ["e-2", "2029-01-01"], ["e-3", "2026-12-15"]]), members: new Set(["e-1", "e-2", "e-3"]), names: new Map([["e-1", "An"], ["e-2", "Bình"], ["e-3", "Cường"]]), ...over,
});
const codes = (i: RosterCheckInput) => rosterIssues(i).map((x) => x.code).sort();

describe("ca qua đêm", () => {
  it("giờ kết thúc sang ngày hôm sau", () => {
    const w = shiftWindow(CA["ca-d"], W);
    expect(w.start.toISOString()).toBe("2026-12-14T15:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-12-14T23:00:00.000Z");
  });
});

describe("kiểm lịch trực (Q-P3)", () => {
  it("lịch hợp lệ: 5 ca sáng, nghỉ cuối tuần", () => {
    expect(codes(base([0, 1, 2, 3, 4].map((d) => sh("e-1", addDays(W, d), "ca-s"))))).toEqual([]);
  });
  it("trùng giờ ở hai mục tiêu là lỗi", () => {
    const i = base([sh("e-1", W, "ca-s"), sh("e-1", W, "ca-s", "s-02")]);
    expect(codes(i)).toEqual(["overlap"]);
    expect(canPublish(rosterIssues(i))).toBe(false);
  });
  it("nghỉ dưới 12 giờ giữa hai ca là lỗi", () => {
    expect(codes(base([sh("e-1", W, "ca-c"), sh("e-1", addDays(W, 1), "ca-s")]))).toEqual(["rest"]);
  });
  it("làm cả 7 ngày thì không có 24 giờ nghỉ liền", () => {
    expect(codes(base([0, 1, 2, 3, 4, 5, 6].map((d) => sh("e-1", addDays(W, d), "ca-s"))))).toEqual(["week_hours", "weekly_rest"]);
  });
  it("ca 12 tiếng 5 đêm: vượt 48 giờ chỉ là cảnh báo", () => {
    const i = base([0, 1, 2, 3, 4].map((d) => sh("e-2", addDays(W, d), "ca-12")));
    expect(codes(i)).toEqual(["week_hours"]);
    expect(canPublish(rosterIssues(i))).toBe(true);
  });
  it("chứng chỉ hết hạn, đơn nghỉ đã duyệt, chưa điều động", () => {
    const i = base([sh("e-3", addDays(W, 2), "ca-s"), sh("e-2", W, "ca-s")], {
      leaves: [{ employeeId: "e-2", fromDate: W, toDate: W }], members: new Set(["e-3"]),
    });
    expect(codes(i)).toEqual(["cert", "leave", "not_member"]);
  });
  it("thiếu quân số theo định biên là cảnh báo", () => {
    const i = base([sh("e-1", W, "ca-s")], { requirements: [{ templateId: "ca-s", daysOfWeek: [1], headcount: 2 }] });
    expect(rosterIssues(i)).toMatchObject([{ code: "understaffed", severity: "warning", date: W, message: "Thiếu 1 người." }]);
  });
});

describe("người thay thế", () => {
  it("bỏ người bị chặn; ưu tiên cùng mục tiêu, ít giờ", () => {
    const r = rankReplacements([
      { employeeId: "a", fullName: "An", member: false, weekMinutes: 0, blocking: [] },
      { employeeId: "b", fullName: "Bình", member: true, weekMinutes: 2400, blocking: [] },
      { employeeId: "c", fullName: "Cường", member: true, weekMinutes: 960, blocking: [] },
      { employeeId: "d", fullName: "Dũng", member: true, weekMinutes: 0, blocking: ["rest"] },
    ]);
    expect(r.map((x) => x.employeeId)).toEqual(["c", "b", "a"]);
  });
  it("quá 24 giờ chưa có người thay là trễ cam kết", () => {
    const vang = new Date("2026-12-14T08:00:00+07:00");
    expect(replacementOverdue(vang, null, new Date("2026-12-15T07:59:00+07:00"))).toBe(false);
    expect(replacementOverdue(vang, null, new Date("2026-12-15T08:01:00+07:00"))).toBe(true);
    expect(replacementOverdue(vang, new Date("2026-12-14T20:00:00+07:00"), new Date("2026-12-20T00:00:00+07:00"))).toBe(false);
  });
});
