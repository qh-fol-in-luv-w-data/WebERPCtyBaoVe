import { userSchema } from "@/lib/domain/dot3-schemas";
import { parseScopeKey, ROLE_LABEL, ROLE_PERMISSIONS, scopeKey, type Permission } from "@/lib/domain/permissions";
import type { AppUser, AuditEntry, ID, ISODateTime, RoleCode, Scope } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface UserRow {
  id: ID; username: string; displayName: string; role: RoleCode; roleLabel: string; scopeLabel: string; status: AppUser["status"];
  employee: { id: ID; code: string; name: string } | null; lastLoginAt: ISODateTime | null;
}
export interface UserDetail {
  user: AppUser; row: UserRow; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { lock: boolean; lockBlock: string | null; unlock: boolean };
}
export interface Option { value: string; label: string }
export interface UserFormOptions { scopes: { company: Option[]; branch: Option[]; site: Option[] }; employees: Option[] }

/** Phạm vi theo vai trò (H-1) */
export const ROLE_SCOPE_TYPE: Record<RoleCode, Scope["type"]> = {
  admin: "company", hr: "company", accountant: "company", branch_manager: "branch", site_commander: "site", guard: "site",
};
const SCOPE_TYPE_LABEL: Record<Scope["type"], string> = { company: "toàn công ty", branch: "một chi nhánh", site: "một mục tiêu" };
const FIELD_ROLES: RoleCode[] = ["site_commander", "guard"];

/** Nhãn module và hành động cho ma trận quyền (H-5) */
const MODULE_LABEL: Record<string, string> = {
  dashboard: "Tổng quan", employee: "Nhân sự", profile: "Lý lịch", labor_book: "Sổ lao động", site: "Mục tiêu", patrol: "Tuần tra", report: "Báo cáo ngày",
  incident: "Sự cố", action: "Việc cần xử lý", weekly_report: "Báo cáo tuần", training: "Đào tạo", customer: "Khách hàng", survey: "Khảo sát",
  shift: "Phân ca", attendance: "Chấm công", payroll: "Lương", payslip: "Phiếu lương", contract: "Hợp đồng", audit: "Audit log", system: "Hệ thống",
};
export const PERMISSION_LABEL: Record<Permission, string> = {
  "dashboard.read": "Xem", "employee.read": "Xem", "employee.write": "Thêm, sửa", "employee.read_sensitive": "Xem thông tin nhạy cảm", "profile.export": "Xuất",
  "labor_book.read": "Xem, xuất", "site.read": "Xem", "patrol.read": "Xem giám sát", "patrol.configure": "Cấu hình", "patrol.submit": "Tuần tra trên app",
  "report.read": "Xem", "report.approve": "Duyệt, gửi khách", "system.admin": "Quản trị", "incident.read": "Xem", "incident.write": "Báo, xử lý",
  "action.read": "Xem", "action.manage": "Giao, đóng", "action.update": "Cập nhật", "weekly_report.read": "Xem", "weekly_report.submit": "Nộp",
  "weekly_report.review": "Duyệt", "weekly_report.configure": "Cấu hình mẫu", "training.read": "Xem", "training.manage": "Quản lý khóa học", "training.learn": "Học trên app",
  "customer.write": "Thêm, sửa", "survey.read": "Xem", "survey.manage": "Quản lý", "shift.read": "Xem", "shift.manage": "Xếp lịch", "shift.approve": "Duyệt đơn",
  "shift.self": "Lịch của mình", "attendance.read": "Xem", "attendance.self": "Vào, ra ca", "attendance.record": "Ghi tay", "attendance.approve_time": "Duyệt công",
  "attendance.approve_pay": "Duyệt lương", "payroll.read": "Xem", "payroll.manage": "Tính, khóa kỳ", "payslip.self": "Phiếu của mình", "contract.read": "Xem kho",
  "contract.service.read": "Xem HĐ dịch vụ", "contract.service.manage": "Quản lý HĐ dịch vụ", "contract.labor.read": "Xem HĐ lao động",
  "contract.labor.manage": "Quản lý HĐ lao động", "contract.template.manage": "Quản lý mẫu", "audit.read": "Xem",
};
export const ROLE_ORDER: RoleCode[] = ["admin", "branch_manager", "hr", "accountant", "site_commander", "guard"];

export function roleMatrix(): { module: string; label: string; actions: { perm: Permission; label: string; roles: Record<RoleCode, boolean> }[] }[] {
  const groups = new Map<string, Permission[]>();
  for (const perm of Object.keys(PERMISSION_LABEL) as Permission[]) {
    const m = perm.split(".")[0]!;
    groups.set(m, [...(groups.get(m) ?? []), perm]);
  }
  return [...groups].map(([module, perms]) => ({
    module, label: MODULE_LABEL[module] ?? module,
    actions: perms.map((perm) => ({ perm, label: PERMISSION_LABEL[perm], roles: Object.fromEntries(ROLE_ORDER.map((r) => [r, ROLE_PERMISSIONS[r].includes(perm)])) as Record<RoleCode, boolean> })),
  }));
}

export function scopeLabel(db: Db, scope: Scope): string {
  if (scope.type === "company") return "Toàn công ty";
  if (scope.type === "branch") return db.branches.find((b) => b.id === scope.branchId)?.name ?? "Chi nhánh";
  const s = db.sites.find((x) => x.id === scope.siteId);
  return s ? `${s.code} – ${s.name}` : "Mục tiêu";
}

function row(db: Db, u: AppUser): UserRow {
  const e = u.employeeId ? db.employees.find((x) => x.id === u.employeeId) : undefined;
  return {
    id: u.id, username: u.username, displayName: u.displayName, role: u.role, roleLabel: ROLE_LABEL[u.role], scopeLabel: scopeLabel(db, u.scope), status: u.status,
    employee: e ? { id: e.id, code: e.code, name: e.fullName } : null, lastLoginAt: u.lastLoginAt,
  };
}

export function listUsers(ctx: Ctx, filter: { role?: string; status?: string } = {}): UserRow[] {
  requirePerm(ctx, "system.admin");
  return ctx.db.users
    .filter((u) => (!filter.role || u.role === filter.role) && (!filter.status || u.status === filter.status))
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.username.localeCompare(b.username))
    .map((u) => row(ctx.db, u));
}

const activeAdmins = (db: Db) => db.users.filter((u) => u.role === "admin" && u.status === "active");

function lockBlock(ctx: Ctx, u: AppUser): string | null {
  if (u.id === ctx.user.id) return "Không tự khóa tài khoản của mình.";
  if (u.role === "admin" && u.status === "active" && activeAdmins(ctx.db).length <= 1) return "Không khóa quản trị viên còn hoạt động cuối cùng.";
  return null;
}

export function getUser(ctx: Ctx, id: ID): UserDetail {
  requirePerm(ctx, "system.admin");
  const u = ctx.db.users.find((x) => x.id === id);
  if (!u) throw new NotFoundError("Không tìm thấy người dùng.");
  const block = u.status === "active" ? lockBlock(ctx, u) : null;
  return {
    user: u, row: row(ctx.db, u), activity: auditFor(ctx.db, "user", id), userNames: Object.fromEntries(ctx.db.users.map((x) => [x.id, x.displayName])),
    can: { lock: u.status === "active" && block === null, lockBlock: block, unlock: u.status === "locked" },
  };
}

/** Lựa chọn cho form người dùng: phạm vi theo loại, nhân viên đang làm việc chưa có tài khoản (cộng nhân viên của chính tài khoản đang sửa) */
export function userFormOptions(ctx: Ctx, editingId?: ID): UserFormOptions {
  requirePerm(ctx, "system.admin");
  const { db } = ctx;
  const editing = editingId ? db.users.find((u) => u.id === editingId) : undefined;
  const linked = new Set(db.users.filter((u) => u.employeeId && u.id !== editingId).map((u) => u.employeeId!));
  return {
    scopes: {
      company: [{ value: "company", label: "Toàn công ty" }],
      branch: db.branches.filter((b) => b.active || (editing?.scope.type === "branch" && editing.scope.branchId === b.id))
        .map((b) => ({ value: scopeKey({ type: "branch", branchId: b.id }), label: b.name })),
      site: db.sites.filter((s) => s.status === "active" || (editing?.scope.type === "site" && editing.scope.siteId === s.id))
        .map((s) => ({ value: scopeKey({ type: "site", siteId: s.id }), label: `${s.code} – ${s.name}` })),
    },
    employees: db.employees.filter((e) => e.status !== "terminated" && !linked.has(e.id)).map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` })),
  };
}

type Parsed = { username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null };

function parseUser(ctx: Ctx, raw: unknown, editing: AppUser | null): ActionResult<Parsed> {
  const { db } = ctx;
  const parsed = userSchema.safeParse(editing ? { ...(raw as object), username: editing.username } : raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (!editing && db.users.some((u) => u.username === v.username)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { username: "Tên đăng nhập đã có" } };
  const scope = parseScopeKey(v.scopeKey);
  const want = ROLE_SCOPE_TYPE[v.role];
  if (!scope || scope.type !== want) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: `Vai trò ${ROLE_LABEL[v.role]} dùng phạm vi ${SCOPE_TYPE_LABEL[want]}` } };
  if (scope.type === "branch") {
    const b = db.branches.find((x) => x.id === scope.branchId);
    const kept = editing?.scope.type === "branch" && editing.scope.branchId === scope.branchId;
    if (!b) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: "Không tìm thấy chi nhánh" } };
    if (!b.active && !kept) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: "Chi nhánh đã tắt" } };
  }
  if (scope.type === "site") {
    const s = db.sites.find((x) => x.id === scope.siteId);
    const kept = editing?.scope.type === "site" && editing.scope.siteId === scope.siteId;
    if (!s) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: "Không tìm thấy mục tiêu" } };
    if (s.status !== "active" && !kept) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: "Mục tiêu đã ngừng hoạt động" } };
  }
  let employeeId: ID | null = null;
  if (v.employeeId) {
    const e = db.employees.find((x) => x.id === v.employeeId);
    if (!e || e.status === "terminated") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chọn nhân viên đang làm việc" } };
    const other = db.users.find((u) => u.employeeId === e.id && u.id !== editing?.id);
    if (other) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: `Nhân viên này đã có tài khoản ${other.username}` } };
    employeeId = e.id;
  }
  if (FIELD_ROLES.includes(v.role) && !employeeId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chỉ huy và bảo vệ phải gắn với hồ sơ nhân viên" } };
  return { ok: true, data: { username: v.username, displayName: v.displayName, role: v.role, scope, employeeId } };
}

function linkEmployee(db: Db, userId: ID, from: ID | null, to: ID | null) {
  if (from === to) return;
  const old = from ? db.employees.find((e) => e.id === from) : undefined;
  if (old && old.userId === userId) old.userId = null;
  const now = to ? db.employees.find((e) => e.id === to) : undefined;
  if (now) now.userId = userId;
}
const snapshot = (u: AppUser) => ({ displayName: u.displayName, role: u.role, scope: scopeKey(u.scope), employeeId: u.employeeId, status: u.status });

/** H-1: tạo người dùng. Đăng nhập demo không có mật khẩu */
export function createUser(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "system.admin");
  const p = parseUser(ctx, raw, null);
  if (!p.ok) return p;
  const u: AppUser = { id: nextId("u"), username: p.data.username, displayName: p.data.displayName, role: p.data.role, scope: p.data.scope, employeeId: p.data.employeeId, status: "active", lastLoginAt: null };
  ctx.db.users.push(u);
  linkEmployee(ctx.db, u.id, null, u.employeeId);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "user.create", entityType: "user", entityId: u.id, summary: `Tạo tài khoản ${u.username} (${ROLE_LABEL[u.role]})`, before: null, after: snapshot(u) });
  return { ok: true, data: { id: u.id } };
}

/** H-2: đổi tên hiển thị, vai trò, phạm vi, nhân viên. Có hiệu lực ở lần tải trang kế tiếp; audit ghi trước/sau */
export function updateUser(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "system.admin");
  const u = ctx.db.users.find((x) => x.id === id);
  if (!u) throw new NotFoundError("Không tìm thấy người dùng.");
  const p = parseUser(ctx, raw, u);
  if (!p.ok) return p;
  if (u.role === "admin" && p.data.role !== "admin" && u.status === "active" && activeAdmins(ctx.db).length <= 1) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { role: "Không đổi vai trò của quản trị viên còn hoạt động cuối cùng" } };
  }
  const before = snapshot(u);
  linkEmployee(ctx.db, u.id, u.employeeId, p.data.employeeId);
  Object.assign(u, { displayName: p.data.displayName, role: p.data.role, scope: p.data.scope, employeeId: p.data.employeeId });
  const after = snapshot(u);
  if (JSON.stringify(before) === JSON.stringify(after)) return { ok: true, data: undefined };
  recordAudit(ctx.db, { userId: ctx.user.id, action: "user.update", entityType: "user", entityId: u.id, summary: `Sửa tài khoản ${u.username}`, before, after });
  return { ok: true, data: undefined };
}

/** H-3: khóa hoặc mở khóa. Phiên đang mở của tài khoản khóa về trang đăng nhập ở request kế tiếp */
export function setUserLocked(ctx: Ctx, id: ID, locked: boolean): ActionResult {
  requirePerm(ctx, "system.admin");
  const u = ctx.db.users.find((x) => x.id === id);
  if (!u) throw new NotFoundError("Không tìm thấy người dùng.");
  if (locked) {
    const block = lockBlock(ctx, u);
    if (block) return { ok: false, error: block };
  }
  const status = locked ? "locked" : "active";
  if (u.status === status) return { ok: true, data: undefined };
  const before = u.status;
  u.status = status;
  recordAudit(ctx.db, { userId: ctx.user.id, action: locked ? "user.lock" : "user.unlock", entityType: "user", entityId: u.id, summary: `${locked ? "Khóa" : "Mở khóa"} tài khoản ${u.username}`, before: { status: before }, after: { status } });
  return { ok: true, data: undefined };
}

/** Vai trò và số thành viên cho trang Vai trò */
export function roleMembers(ctx: Ctx): { role: RoleCode; label: string; members: UserRow[] }[] {
  const all = listUsers(ctx);
  return ROLE_ORDER.map((role) => ({ role, label: ROLE_LABEL[role], members: all.filter((u) => u.role === role) }));
}

