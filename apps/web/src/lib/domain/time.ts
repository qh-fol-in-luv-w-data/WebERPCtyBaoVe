import type { ISODate, ISODateTime } from "./types";

export const VN_OFFSET = "+07:00";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function vnDateTime(date: ISODate, hhmm: string): Date {
  return new Date(`${date}T${hhmm}:00${VN_OFFSET}`);
}

/** Dịch Date sang "giờ tường VN" rồi đọc bằng getUTC* */
function shifted(d: Date): Date {
  return new Date(d.getTime() + VN_OFFSET_MS);
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toVnDate(d: Date): ISODate {
  const s = shifted(d);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`;
}

export function toIsoVn(d: Date): ISODateTime {
  const s = shifted(d);
  return `${toVnDate(d)}T${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}:${pad(s.getUTCSeconds())}${VN_OFFSET}`;
}

export function vnParts(d: Date): { y: number; m: number; day: number; hh: number; mm: number } {
  const s = shifted(d);
  return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, day: s.getUTCDate(), hh: s.getUTCHours(), mm: s.getUTCMinutes() };
}

export function addDays(date: ISODate, n: number): ISODate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function vnDayOfWeek(date: ISODate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}

export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Ngày lịch hợp lệ dạng yyyy-MM-dd (từ chối 2026-02-31, chuỗi rác). */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === value;
}

/** Thứ Hai của tuần chứa `date` (tuần = thứ Hai → Chủ nhật) */
export function weekStartOf(date: ISODate): ISODate {
  return addDays(date, -((vnDayOfWeek(date) + 6) % 7));
}

/** "yyyy-MM" */
export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}
