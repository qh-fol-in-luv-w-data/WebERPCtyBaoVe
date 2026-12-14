import { toVnDate, vnParts } from "./time";
import type { AttendanceMinutes, ISODate } from "./types";

/** Giờ đêm 22:00–06:00 (BLLĐ 2019 Điều 106 – tham khảo, chờ pháp chế xác nhận) */
export const NIGHT_FROM_HOUR = 22;
export const NIGHT_TO_HOUR = 6;
/** Trễ/về sớm dưới ngưỡng này không thành ngoại lệ (Q-C4) */
export const LATE_GRACE_MIN = 5;
/** Chấm công không gắn ca: quá 8 giờ làm (cộng giờ nghỉ) thì phần sau là làm thêm (Q-C2) */
export const NO_SHIFT_CAPACITY_MIN = 8 * 60;
/** Một lần chấm công dài quá 16 giờ coi là sai dữ liệu (quên chấm ra) */
export const MAX_RECORD_MIN = 16 * 60;

const MIN = 60_000;

export interface SplitInput {
  checkIn: Date; checkOut: Date;
  plannedStart: Date | null; plannedEnd: Date | null;
  breakMinutes: number;
  holidays: ReadonlySet<ISODate>;
}
export interface SplitResult { minutes: AttendanceMinutes; lateMinutes: number; earlyLeaveMinutes: number; workedMinutes: number }

export function isNightMinute(d: Date): boolean {
  const { hh } = vnParts(d);
  return hh >= NIGHT_FROM_HOUR || hh < NIGHT_TO_HOUR;
}

/**
 * Tách phút công (Q-C1, Q-C2, Q-C3). Mỗi phút thuộc đúng một nhóm theo thứ tự ưu tiên:
 * lễ → làm thêm → đêm → thường. Vào sớm hơn giờ ca không được tính; giờ nghỉ giữa ca trừ vào giờ thường rồi giờ đêm.
 */
export function splitMinutes(i: SplitInput): SplitResult {
  if (i.checkOut.getTime() <= i.checkIn.getTime()) throw new RangeError("Giờ ra phải sau giờ vào.");
  const start = i.plannedStart && i.checkIn < i.plannedStart ? i.plannedStart : i.checkIn;
  const total = Math.max(0, Math.floor((i.checkOut.getTime() - start.getTime()) / MIN));
  if (total > MAX_RECORD_MIN) throw new RangeError("Một lần chấm công không được dài quá 16 giờ.");
  const otFrom = i.plannedEnd ? i.plannedEnd.getTime() : start.getTime() + (NO_SHIFT_CAPACITY_MIN + i.breakMinutes) * MIN;
  const m: AttendanceMinutes = { regular: 0, night: 0, overtime: 0, holiday: 0 };
  for (let k = 0; k < total; k++) {
    const t = start.getTime() + k * MIN;
    const d = new Date(t);
    if (i.holidays.has(toVnDate(d))) m.holiday++;
    else if (t >= otFrom) m.overtime++;
    else if (isNightMinute(d)) m.night++;
    else m.regular++;
  }
  let rest = Math.min(i.breakMinutes, m.regular + m.night);
  const fromRegular = Math.min(rest, m.regular);
  m.regular -= fromRegular;
  rest -= fromRegular;
  m.night -= rest;
  const lateMinutes = i.plannedStart ? Math.max(0, Math.floor((i.checkIn.getTime() - i.plannedStart.getTime()) / MIN)) : 0;
  const earlyLeaveMinutes = i.plannedEnd ? Math.max(0, Math.floor((i.plannedEnd.getTime() - i.checkOut.getTime()) / MIN)) : 0;
  return { minutes: m, lateMinutes, earlyLeaveMinutes, workedMinutes: m.regular + m.night + m.overtime + m.holiday };
}

export type AttendanceException = "late" | "early_leave" | "missing_checkout" | "no_shift" | "overtime" | "unassigned";

export function attendanceExceptions(r: {
  checkOutAt: Date | null; hasShift: boolean; plannedEnd: Date | null; lateMinutes: number; earlyLeaveMinutes: number; overtimeMinutes: number; unassigned?: boolean;
}, now: Date): AttendanceException[] {
  const out: AttendanceException[] = [];
  if (r.lateMinutes > LATE_GRACE_MIN) out.push("late");
  if (r.earlyLeaveMinutes > LATE_GRACE_MIN) out.push("early_leave");
  if (!r.checkOutAt && r.plannedEnd && now.getTime() > r.plannedEnd.getTime() + 2 * 3_600_000) out.push("missing_checkout");
  if (!r.hasShift) out.push("no_shift");
  if (r.overtimeMinutes > 0) out.push("overtime");
  if (r.unassigned) out.push("unassigned");
  return out;
}

export function sumMinutes(list: AttendanceMinutes[]): AttendanceMinutes {
  return list.reduce((a, b) => ({ regular: a.regular + b.regular, night: a.night + b.night, overtime: a.overtime + b.overtime, holiday: a.holiday + b.holiday }),
    { regular: 0, night: 0, overtime: 0, holiday: 0 });
}
