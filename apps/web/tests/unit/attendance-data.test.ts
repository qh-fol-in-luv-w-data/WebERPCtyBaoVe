import { beforeEach, describe, expect, it } from "vitest";
import { approvePay, approveTime, checkIn, checkOut, currentShiftFor, editTimes, listAttendance, recordManual, rejectRecords, returnToTime, timesheet } from "@/lib/data/attendance";
import { ForbiddenError } from "@/lib/data/errors";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import type { Ctx } from "@/lib/data/types";
import { sumMinutes } from "@/lib/domain/attendance";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { AttendanceRecord } from "@/lib/domain/types";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const today = toVnDate(new Date(DEMO_NOW));
const at = (iso: string) => new Date(iso);
const asOf = (userId: string, iso: string): Ctx => ({ ...ctxFor(userId), now: at(iso) });
const dropOpen = () => { const db = getDb(); db.attendance = db.attendance.filter((r) => !(r.employeeId === "e-0002" && r.status === "open")); };
const rec = (pred: (r: AttendanceRecord) => boolean) => getDb().attendance.find(pred)!;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("attendance (C5, Q8) vào ca trên app", () => {
  it("31 phút trước ca chưa vào được; 30 phút trước thì vào được; vào lại báo đã vào", () => {
    dropOpen();
    const early = checkIn(asOf(U.guardS1, "2026-12-13T05:29:00+07:00"));
    expect(early).toMatchObject({ ok: false, error: expect.stringContaining("Chưa tới giờ vào ca") });
    const ctx = asOf(U.guardS1, "2026-12-13T05:30:00+07:00");
    const res = checkIn(ctx);
    expect(res).toMatchObject({ ok: true, data: { status: "open", method: "app", workDate: "2026-12-13" } });
    expect(checkIn(ctx)).toEqual({ ok: false, error: "Bạn đã vào ca." });
  });

  it("không có ca hôm nay thì không vào ca được", () => {
    dropOpen();
    expect(currentShiftFor(asOf(U.guardS1, "2026-12-12T10:00:00+07:00"))).toMatchObject({ canCheckIn: false, reason: "Hôm nay bạn không có ca." });
  });

  it("(C1) ra ca sau ca đêm 18:07–06:30: tách phút thường, đêm, làm thêm", () => {
    dropOpen();
    expect(checkIn(asOf(U.guardS1, "2026-12-10T18:07:00+07:00")).ok).toBe(true);
    const res = checkOut(asOf(U.guardS1, "2026-12-11T06:30:00+07:00"));
    expect(res).toMatchObject({ ok: true, data: { minutes: { regular: 233, night: 480, overtime: 30, holiday: 0 }, lateMinutes: 7, status: "pending" } });
  });

  it("seed: bảo vệ S01 đang trong ca đêm nay và ra ca được", () => {
    const cur = currentShiftFor(ctxFor(U.guardS1));
    expect(cur).toMatchObject({ canCheckOut: true, canCheckIn: false });
    expect(cur.record?.status).toBe("open");
  });
});

describe("attendance (C7) chấm hộ", () => {
  const input = { employeeId: "e-0005", siteId: S.s1, shiftAssignmentId: "", checkInDate: addDays(today, -1), checkInTime: "08:00", checkOutDate: addDays(today, -1), checkOutTime: "16:00", reason: "Điện thoại hết pin" };
  it("thiếu lý do thì lỗi; đủ thì ghi người chấm là chỉ huy; ngoài phạm vi thì cấm", () => {
    expect(recordManual(ctxFor(U.commanderS1), { ...input, reason: "" })).toMatchObject({ ok: false, fieldErrors: { reason: expect.any(String) } });
    const res = recordManual(ctxFor(U.commanderS1), input);
    expect(res).toMatchObject({ ok: true, data: { method: "commander", recordedBy: U.commanderS1, status: "pending", methodNote: "Điện thoại hết pin" } });
    expect(() => recordManual(ctxFor(U.commanderS1), { ...input, employeeId: "e-0027", siteId: S.s4 })).toThrow(ForbiddenError);
  });
});

describe("attendance (C8, C9) sửa và duyệt", () => {
  it("sửa giờ: bản đã duyệt công thì lỗi; bản chờ thì tính lại và ghi nhật ký trước/sau", () => {
    const approved = rec((r) => r.status === "time_approved" && r.siteId === S.s1);
    const edit = { checkInDate: approved.workDate, checkInTime: "06:00", checkOutDate: approved.workDate, checkOutTime: "17:00", reason: "Sửa theo sổ trực" };
    expect(editTimes(ctxFor(U.commanderS1), approved.id, edit)).toMatchObject({ ok: false, error: expect.stringContaining("đã duyệt công") });
    const pending = rec((r) => r.status === "pending" && r.siteId === S.s1 && r.shiftAssignmentId !== null);
    const shift = getDb().shiftAssignments.find((a) => a.id === pending.shiftAssignmentId)!;
    const start = shift.plannedStart.slice(11, 16);
    const res = editTimes(ctxFor(U.commanderS1), pending.id, { checkInDate: shift.plannedStart.slice(0, 10), checkInTime: start, checkOutDate: shift.plannedEnd.slice(0, 10), checkOutTime: shift.plannedEnd.slice(11, 16), reason: "Sửa theo sổ trực" });
    expect(res.ok).toBe(true);
    expect(pending.lateMinutes).toBe(0);
    const log = getDb().audit.filter((a) => a.action === "attendance.edit" && a.entityId === pending.id);
    expect(log).toHaveLength(1);
    expect(log[0]!.before).toHaveProperty("checkInAt");
  });

  it("không tự duyệt công của mình; một bản lỗi thì cả lô không đổi", () => {
    const db = getDb();
    const other = rec((r) => r.status === "pending" && r.siteId === S.s1 && r.employeeId !== "e-0001");
    const own = { ...other, id: "att-own", employeeId: "e-0001", shiftAssignmentId: null };
    db.attendance.push(own);
    const res = approveTime(ctxFor(U.commanderS1), [other.id, own.id]);
    expect(res).toMatchObject({ ok: false, error: expect.stringContaining("Không tự duyệt công của mình") });
    expect(other.status).toBe("pending");
    expect(approveTime(ctxFor(U.commanderS1), [other.id])).toEqual({ ok: true, data: { count: 1 } });
    expect(other).toMatchObject({ status: "time_approved", timeApprovedBy: U.commanderS1 });
  });

  it("duyệt lương cần duyệt công trước; trả lại về chờ duyệt công kèm ghi chú", () => {
    const pending = rec((r) => r.status === "pending");
    expect(approvePay(ctxFor(U.accountant), [pending.id])).toMatchObject({ ok: false, error: expect.stringContaining("Cần duyệt công trước") });
    const approved = rec((r) => r.status === "time_approved");
    expect(returnToTime(ctxFor(U.accountant), [approved.id], { reason: "Giờ ra không khớp sổ" }).ok).toBe(true);
    expect(approved).toMatchObject({ status: "pending", returnNote: "Giờ ra không khớp sổ" });
    expect(rejectRecords(ctxFor(U.commanderS1), [pending.id], { reason: "x" })).toMatchObject({ ok: false, fieldErrors: { reason: expect.any(String) } });
  });

  it("(C10) mọi thao tác ghi trên bản thuộc kỳ đã khóa báo kỳ đã khóa", () => {
    const old = rec((r) => r.status === "pay_approved" && r.siteId === S.s1);
    expect(() => returnToTime(ctxFor(U.accountant), [old.id], { reason: "Kiểm tra lại giờ" })).toThrow(PayrollLockedError);
    expect(() => editTimes(ctxFor(U.commanderS1), old.id, { checkInDate: old.workDate, checkInTime: "06:00", checkOutDate: old.workDate, checkOutTime: "17:00", reason: "Sửa theo sổ" })).toThrow(PayrollLockedError);
    expect(() => recordManual(ctxFor(U.commanderS1), { employeeId: "e-0005", siteId: S.s1, shiftAssignmentId: "", checkInDate: old.workDate, checkInTime: "08:00", checkOutDate: old.workDate, checkOutTime: "16:00", reason: "Chấm bù tháng trước" })).toThrow(PayrollLockedError);
  });
});

describe("attendance danh sách và bảng công", () => {
  it("(C4) quên chấm ra hiện khi quá 2 giờ sau giờ hết ca", () => {
    expect(listAttendance(ctxFor(U.managerHn), { exception: "missing_checkout" })).toHaveLength(0);
    const later = asOf(U.managerHn, "2026-12-11T08:30:00+07:00");
    expect(listAttendance(later, { exception: "missing_checkout" }).map((r) => r.employeeId)).toContain("e-0002");
  });

  it("bảo vệ chỉ thấy bản của mình; quản lý HN không thấy HCM", () => {
    expect(listAttendance(ctxFor(U.guardS1)).every((r) => r.employeeId === "e-0002")).toBe(true);
    expect(listAttendance(ctxFor(U.managerHn)).some((r) => r.siteId === S.s4)).toBe(false);
  });

  it("bảng công: tổng 4 nhóm giờ bằng tổng các bản không bị từ chối", () => {
    const code = today.slice(0, 7);
    const t = timesheet(ctxFor(U.managerHn), "e-0002", code);
    const expected = sumMinutes(getDb().attendance.filter((r) => r.employeeId === "e-0002" && r.workDate.startsWith(code) && r.status !== "rejected").map((r) => r.minutes));
    expect(t.totals).toEqual(expected);
    expect(t.rows.length).toBeGreaterThan(0);
    expect(() => timesheet(ctxFor(U.guardS1), "e-0005", code)).toThrow(ForbiddenError);
  });
});
