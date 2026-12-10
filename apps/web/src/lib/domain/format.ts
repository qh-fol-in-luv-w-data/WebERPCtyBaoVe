import { vnParts } from "./time";

const numberFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const pad = (n: number) => String(n).padStart(2, "0");

function toDate(d: string | Date): Date {
  if (d instanceof Date) return d;
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00+07:00`) : new Date(d);
}

export function formatNumber(n: number): string {
  return numberFmt.format(n);
}

const percentFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function formatPercent(n: number | null): string {
  return n === null ? "—" : `${percentFmt.format(n)}%`;
}

export function formatVnd(n: number): string {
  return `${n < 0 ? "-" : ""}${numberFmt.format(Math.abs(n))} ₫`;
}

export function formatDate(d: string | Date): string {
  const p = vnParts(toDate(d));
  return `${pad(p.day)}/${pad(p.m)}/${p.y}`;
}

export function formatTime(d: string | Date): string {
  const p = vnParts(toDate(d));
  return `${pad(p.hh)}:${pad(p.mm)}`;
}

export function formatDateTime(d: string | Date): string {
  return `${formatDate(d)} ${formatTime(d)}`;
}
