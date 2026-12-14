import { formatDateTime } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import type { AuditEntry, ID, ISODate } from "@/lib/domain/types";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";

/** Audit log chỉ đọc (H-6). Module này cố ý không có hàm sửa hay xóa */
export const AUDIT_PAGE_SIZE = 50;

export interface AuditFilter { from?: ISODate | ""; to?: ISODate | ""; userId?: ID | ""; module?: string; entityType?: string }
export interface AuditRow { id: ID; occurredAt: string; userName: string; action: string; module: string; entityType: string; entityId: ID; summary: string; hasDiff: boolean }
export interface AuditPage {
  rows: AuditRow[]; total: number; page: number; pages: number;
  options: { users: { value: string; label: string }[]; modules: { value: string; label: string }[]; entityTypes: { value: string; label: string }[] };
}
export interface DiffRow { field: string; before: string; after: string; changed: boolean }

export const moduleOf = (action: string) => action.split(".")[0] ?? action;
const MODULE_LABEL: Record<string, string> = {
  auth: "Đăng nhập", user: "Người dùng", settings: "Cài đặt", employee: "Nhân sự", customer: "Khách hàng", site: "Mục tiêu", patrol: "Tuần tra", report: "Báo cáo ngày",
  incident: "Sự cố", action: "Việc cần xử lý", action_item: "Việc cần xử lý", weekly_report: "Báo cáo tuần", weekly_template: "Mẫu báo cáo tuần",
  training: "Đào tạo", course: "Khóa học", training_path: "Lộ trình đào tạo", survey: "Khảo sát", survey_schedule: "Lịch khảo sát", survey_template: "Mẫu khảo sát",
  roster: "Phân ca", shift: "Phân ca", staffing: "Định biên", leave: "Đơn nghỉ", swap: "Nhường ca", attendance: "Chấm công",
  payroll: "Lương", pay_rate: "Đơn giá", formula: "Công thức lương", pay_component: "Khoản lương", contract: "Hợp đồng",
};
const moduleLabel = (m: string) => (MODULE_LABEL[m] ? `${MODULE_LABEL[m]} (${m})` : m);
const ENTITY_LABEL: Record<string, string> = {
  user: "Người dùng", settings: "Cài đặt", employee: "Nhân sự", customer: "Khách hàng", site: "Mục tiêu", patrol: "Tuần tra", daily_report: "Báo cáo ngày",
  incident: "Sự cố", action_item: "Việc cần xử lý", weekly_report: "Báo cáo tuần", weekly_template: "Mẫu báo cáo tuần",
  training_course: "Khóa học", training_path: "Lộ trình đào tạo", enrollment: "Học tập", survey_schedule: "Lịch khảo sát", survey_template: "Mẫu khảo sát",
  survey_invitation: "Thư mời khảo sát", roster: "Lịch trực", shift_assignment: "Ca trực", leave_request: "Đơn nghỉ", swap_request: "Nhường ca",
  attendance: "Chấm công", payroll_period: "Kỳ lương", pay_rate: "Đơn giá", pay_formula: "Công thức lương", pay_component: "Khoản lương",
  service_contract: "HĐ dịch vụ", labor_contract: "HĐ lao động", contract_document: "Văn bản hợp đồng", contract_template: "Mẫu hợp đồng",
};
const entityLabel = (t: string) => (ENTITY_LABEL[t] ? `${ENTITY_LABEL[t]} (${t})` : t);

export function listAudit(ctx: Ctx, filter: AuditFilter = {}, page = 1): AuditPage {
  requirePerm(ctx, "audit.read");
  const { db } = ctx;
  const names = new Map(db.users.map((u) => [u.id, u.displayName]));
  const matched = db.audit.map((e, i) => ({ e, i })).filter(({ e }) => {
    const day = toVnDate(new Date(e.occurredAt));
    return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to) && (!filter.userId || e.userId === filter.userId)
      && (!filter.module || moduleOf(e.action) === filter.module) && (!filter.entityType || e.entityType === filter.entityType);
  }).sort((a, b) => b.e.occurredAt.localeCompare(a.e.occurredAt) || b.i - a.i).map(({ e }) => e);
  const pages = Math.max(1, Math.ceil(matched.length / AUDIT_PAGE_SIZE));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  return {
    total: matched.length, page: p, pages,
    rows: matched.slice((p - 1) * AUDIT_PAGE_SIZE, p * AUDIT_PAGE_SIZE).map((e) => ({
      id: e.id, occurredAt: e.occurredAt, userName: e.userId ? names.get(e.userId) ?? e.userId : "Hệ thống", action: e.action, module: moduleOf(e.action),
      entityType: e.entityType, entityId: e.entityId, summary: e.summary, hasDiff: e.before !== null || e.after !== null,
    })),
    options: {
      users: db.users.map((u) => ({ value: u.id, label: `${u.displayName} (${u.username})` })),
      modules: uniq(db.audit.map((e) => moduleOf(e.action))).map((m) => ({ value: m, label: moduleLabel(m) })),
      entityTypes: uniq(db.audit.map((e) => e.entityType)).map((t) => ({ value: t, label: entityLabel(t) })),
    },
  };
}

export function getAuditEntry(ctx: Ctx, id: ID): AuditEntry | null {
  requirePerm(ctx, "audit.read");
  return ctx.db.audit.find((e) => e.id === id) ?? null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") return /^\d{4}-\d{2}-\d{2}T/.test(v) ? formatDateTime(v) : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

/** So sánh trước/sau theo từng trường (một cấp). Giá trị không phải object hiện thành một dòng "Giá trị" */
export function auditDiff(entry: Pick<AuditEntry, "before" | "after">): DiffRow[] {
  const { before, after } = entry;
  if (!isRecord(before) && !isRecord(after)) {
    if (before === null && after === null) return [];
    return [{ field: "Giá trị", before: show(before), after: show(after), changed: JSON.stringify(before) !== JSON.stringify(after) }];
  }
  const b = isRecord(before) ? before : {}, a = isRecord(after) ? after : {};
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  return keys.map((field) => ({ field, before: show(b[field]), after: show(a[field]), changed: JSON.stringify(b[field]) !== JSON.stringify(a[field]) }));
}
