import type { CompanySettings } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { branchSchema, companySchema, holidaySchema, shiftTemplateSchema } from "@/lib/domain/dot3-schemas";
import { formatDate } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import type { Branch, Holiday, ID, ShiftTemplate } from "@/lib/domain/types";
import { nextId } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { assertPeriodOpen } from "./payroll-guard";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

/** Thông tin công ty đang dùng (Q26). `COMPANY` trong domain chỉ còn là giá trị seed. */
export function getCompany(db: Pick<Db, "settings">): CompanySettings {
  return db.settings.company;
}

// ===== Cài đặt (H-7) =====
export const SHIFT_TEMPLATE_USED_MESSAGE = "Ca mẫu đã dùng. Ngừng dùng và tạo ca mẫu mới.";

export interface ShiftTemplateRow extends ShiftTemplate { usedCount: number }
export interface SettingsView {
  company: CompanySettings; branches: (Branch & { siteCount: number })[]; shiftTemplates: ShiftTemplateRow[]; holidays: (Holiday & { past: boolean })[];
  outboxKinds: { kind: string; label: string; count: number }[];
}

const OUTBOX_LABEL: Record<string, string> = { survey_invitation: "Mời khảo sát khách hàng", weekly_report_reminder: "Nhắc nộp báo cáo tuần", contract_reminder: "Nhắc hạn hợp đồng" };

const usedCount = (db: Db, id: ID) => db.shiftAssignments.filter((a) => a.shiftTemplateId === id).length + db.staffing.filter((s) => s.shiftTemplateId === id).length;

export function settingsView(ctx: Ctx): SettingsView {
  requirePerm(ctx, "system.admin");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  return {
    company: getCompany(db),
    branches: db.branches.map((b) => ({ ...b, siteCount: db.sites.filter((s) => s.branchId === b.id).length })),
    shiftTemplates: db.shiftTemplates.map((t) => ({ ...t, usedCount: usedCount(db, t.id) })).sort((a, b) => Number(b.active) - Number(a.active) || a.startTime.localeCompare(b.startTime)),
    holidays: [...db.holidays].sort((a, b) => a.date.localeCompare(b.date)).map((h) => ({ ...h, past: h.date <= today })),
    outboxKinds: Object.entries(OUTBOX_LABEL).map(([kind, label]) => ({ kind, label, count: db.outbox.filter((m) => m.kind === kind).length })),
  };
}

export function updateCompany(ctx: Ctx, raw: unknown): ActionResult {
  requirePerm(ctx, "system.admin");
  const parsed = companySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const before = { ...ctx.db.settings.company };
  ctx.db.settings.company = { ...parsed.data };
  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.company", entityType: "settings", entityId: "company", summary: "Sửa thông tin công ty", before, after: { ...ctx.db.settings.company } });
  return { ok: true, data: undefined };
}

export function saveBranch(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "system.admin");
  const b = ctx.db.branches.find((x) => x.id === id);
  if (!b) throw new NotFoundError("Không tìm thấy chi nhánh.");
  const parsed = branchSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const before = { name: b.name, address: b.address, phone: b.phone };
  Object.assign(b, parsed.data);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.branch", entityType: "branch", entityId: id, summary: `Sửa chi nhánh ${b.code}`, before, after: { ...parsed.data } });
  return { ok: true, data: undefined };
}

/** Bật/tắt chi nhánh; không xóa. Không tắt chi nhánh còn mục tiêu đang hoạt động */
export function setBranchActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
  requirePerm(ctx, "system.admin");
  const b = ctx.db.branches.find((x) => x.id === id);
  if (!b) throw new NotFoundError("Không tìm thấy chi nhánh.");
  if (!active && ctx.db.sites.some((s) => s.branchId === id && s.status === "active")) return { ok: false, error: "Chi nhánh còn mục tiêu đang hoạt động. Chuyển hoặc ngừng các mục tiêu trước." };
  if (b.active === active) return { ok: true, data: undefined };
  b.active = active;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.branch", entityType: "branch", entityId: id, summary: `${active ? "Bật" : "Tắt"} chi nhánh ${b.code}`, before: { active: !active }, after: { active } });
  return { ok: true, data: undefined };
}

export function addHoliday(ctx: Ctx, raw: unknown): ActionResult {
  requirePerm(ctx, "system.admin");
  const parsed = holidaySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (v.date <= toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { date: "Chỉ thêm ngày lễ trong tương lai" } };
  assertPeriodOpen(ctx.db, v.date);
  if (ctx.db.holidays.some((h) => h.date === v.date)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { date: `Ngày ${formatDate(v.date)} đã là ngày lễ` } };
  ctx.db.holidays.push({ date: v.date, name: v.name });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.holiday_add", entityType: "holiday", entityId: v.date, summary: `Thêm ngày lễ ${formatDate(v.date)}: ${v.name}`, before: null, after: v });
  return { ok: true, data: undefined };
}

export function removeHoliday(ctx: Ctx, date: string): ActionResult {
  requirePerm(ctx, "system.admin");
  const i = ctx.db.holidays.findIndex((h) => h.date === date);
  if (i < 0) throw new NotFoundError("Không tìm thấy ngày lễ.");
  if (date <= toVnDate(ctx.now)) return { ok: false, error: "Không xóa ngày lễ đã qua: công đã tính theo ngày này." };
  assertPeriodOpen(ctx.db, date);
  const [h] = ctx.db.holidays.splice(i, 1);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.holiday_remove", entityType: "holiday", entityId: date, summary: `Xóa ngày lễ ${formatDate(date)}`, before: h, after: null });
  return { ok: true, data: undefined };
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Thêm ca mẫu, hoặc sửa: đổi giờ/nghỉ chỉ khi chưa có ca hay định mức nào dùng; đổi tên luôn được */
export function saveShiftTemplate(ctx: Ctx, raw: unknown, id?: ID): ActionResult<{ id: ID }> {
  requirePerm(ctx, "system.admin");
  const { db } = ctx;
  const existing = id ? db.shiftTemplates.find((t) => t.id === id) : undefined;
  if (id && !existing) throw new NotFoundError("Không tìm thấy ca mẫu.");
  const parsed = shiftTemplateSchema.safeParse(existing ? { ...(raw as object), code: existing.code } : raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const duration = (toMin(v.endTime) - toMin(v.startTime) + 1440) % 1440;
  if (v.breakMinutes >= duration) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { breakMinutes: "Nghỉ giữa ca phải nhỏ hơn thời lượng ca" } };
  if (!existing && db.shiftTemplates.some((t) => t.code === v.code)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã ca đã có" } };
  const fields = { name: v.name, startTime: v.startTime, endTime: v.endTime, breakMinutes: v.breakMinutes, isOvernight: v.endTime <= v.startTime };
  if (existing) {
    const timeChanged = existing.startTime !== v.startTime || existing.endTime !== v.endTime || existing.breakMinutes !== v.breakMinutes;
    if (timeChanged && usedCount(db, existing.id) > 0) return { ok: false, error: SHIFT_TEMPLATE_USED_MESSAGE };
    const before = { ...existing };
    Object.assign(existing, fields);
    recordAudit(db, { userId: ctx.user.id, action: "settings.shift_template", entityType: "shift_template", entityId: existing.id, summary: `Sửa ca mẫu ${existing.code}`, before, after: { ...existing } });
    return { ok: true, data: { id: existing.id } };
  }
  const t: ShiftTemplate = { id: nextId("st"), code: v.code, active: true, ...fields };
  db.shiftTemplates.push(t);
  recordAudit(db, { userId: ctx.user.id, action: "settings.shift_template", entityType: "shift_template", entityId: t.id, summary: `Thêm ca mẫu ${t.code}`, before: null, after: t });
  return { ok: true, data: { id: t.id } };
}

export function setShiftTemplateActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
  requirePerm(ctx, "system.admin");
  const t = ctx.db.shiftTemplates.find((x) => x.id === id);
  if (!t) throw new NotFoundError("Không tìm thấy ca mẫu.");
  if (t.active === active) return { ok: true, data: undefined };
  t.active = active;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.shift_template", entityType: "shift_template", entityId: id, summary: `${active ? "Dùng lại" : "Ngừng dùng"} ca mẫu ${t.code}`, before: { active: !active }, after: { active } });
  return { ok: true, data: undefined };
}
