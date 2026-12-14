import { addDays } from "./time";
import type { ISODate } from "./types";

export const LABOR_NOTICE_DAYS = 30;

export type ContractPhase = "draft" | "active" | "expiring" | "expired" | "terminated";

export function reminderDate(effectiveTo: ISODate | null, noticeDays: number): ISODate | null {
  return effectiveTo ? addDays(effectiveTo, -noticeDays) : null;
}

/** Trạng thái hiển thị (Q-H3): "sắp hết hạn" từ ngày nhắc; "hết hạn" sau effectiveTo. Không lưu, tính khi đọc. */
export function contractPhase(c: { status: "draft" | "active" | "terminated"; effectiveTo: ISODate | null; noticeDays: number }, today: ISODate): ContractPhase {
  if (c.status !== "active") return c.status;
  if (c.effectiveTo && today > c.effectiveTo) return "expired";
  const r = reminderDate(c.effectiveTo, c.noticeDays);
  return r && today >= r ? "expiring" : "active";
}

/** Điền mẫu: {{khoa}} → giá trị. Trả cả các khóa còn thiếu để chặn duyệt. */
export function fillTemplate(body: string, values: Readonly<Record<string, string>>): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const text = body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, k: string) => {
    const v = values[k]?.trim();
    if (!v) { missing.add(k); return `{{${k}}}`; }
    return v;
  });
  return { text, missing: [...missing] };
}

export function placeholdersOf(body: string): string[] {
  return [...new Set([...body.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/g)].map((m) => m[1]!))];
}
