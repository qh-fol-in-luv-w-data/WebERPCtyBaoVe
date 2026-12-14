import type { AppUser, ID, RoleCode, Scope } from "./types";

export type Permission =
  | "dashboard.read" | "employee.read" | "employee.write" | "employee.read_sensitive" | "profile.export" | "labor_book.read"
  | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin"
  | "incident.read" | "incident.write" | "action.read" | "action.manage" | "action.update"
  | "weekly_report.read" | "weekly_report.submit" | "weekly_report.review" | "weekly_report.configure"
  | "training.read" | "training.manage" | "training.learn" | "customer.write" | "survey.read" | "survey.manage"
  // Đợt 3
  | "shift.read" | "shift.manage" | "shift.approve" | "shift.self"
  | "attendance.read" | "attendance.self" | "attendance.record" | "attendance.approve_time" | "attendance.approve_pay"
  | "payroll.read" | "payroll.manage" | "payslip.self"
  | "contract.read" | "contract.service.read" | "contract.service.manage" | "contract.labor.read" | "contract.labor.manage" | "contract.template.manage"
  | "audit.read";

const ALL: Permission[] = [
  "dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read",
  "site.read", "patrol.read", "patrol.configure", "patrol.submit", "report.read", "report.approve", "system.admin",
  "incident.read", "incident.write", "action.read", "action.manage", "action.update",
  "weekly_report.read", "weekly_report.submit", "weekly_report.review", "weekly_report.configure",
  "training.read", "training.manage", "training.learn", "customer.write", "survey.read", "survey.manage",
  "shift.read", "shift.manage", "shift.approve", "shift.self",
  "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "attendance.approve_pay",
  "payroll.read", "payroll.manage", "payslip.self",
  "contract.read", "contract.service.read", "contract.service.manage", "contract.labor.read", "contract.labor.manage", "contract.template.manage",
  "audit.read",
];

export const ROLE_LABEL: Record<RoleCode, string> = {
  admin: "Quản trị hệ thống", branch_manager: "Quản lý chi nhánh", hr: "Nhân sự", accountant: "Kế toán",
  site_commander: "Chỉ huy mục tiêu", guard: "Nhân viên bảo vệ",
};

export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
  admin: ALL,
  branch_manager: ["dashboard.read", "employee.read", "employee.write", "profile.export", "labor_book.read", "site.read", "patrol.read", "patrol.configure", "report.read", "report.approve",
    "incident.read", "incident.write", "action.read", "action.manage", "weekly_report.read", "weekly_report.review", "training.read", "customer.write", "survey.read",
    "shift.read", "shift.manage", "shift.approve", "attendance.read", "attendance.record", "attendance.approve_time",
    "contract.read", "contract.service.read", "contract.service.manage"],
  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read", "training.read", "training.manage",
    "shift.read", "attendance.read", "contract.read", "contract.labor.read", "contract.labor.manage", "contract.template.manage"],
  accountant: ["dashboard.read", "employee.read", "employee.read_sensitive",
    "attendance.read", "attendance.approve_pay", "payroll.read", "payroll.manage", "contract.read", "contract.service.read"],
  site_commander: ["dashboard.read", "employee.read", "site.read", "patrol.read", "patrol.submit", "report.read",
    "incident.read", "incident.write", "action.read", "action.update", "weekly_report.read", "weekly_report.submit", "training.learn",
    "shift.read", "shift.approve", "shift.self", "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "payslip.self"],
  guard: ["patrol.submit", "training.learn", "shift.self", "attendance.self", "payslip.self"],
};

export function can(user: Pick<AppUser, "role">, perm: Permission): boolean {
  return ROLE_PERMISSIONS[user.role].includes(perm);
}

export interface ScopeTarget { branchId: ID; siteIds: ID[] }

export function inScope(scope: Scope, target: ScopeTarget): boolean {
  if (scope.type === "company") return true;
  if (scope.type === "branch") return target.branchId === scope.branchId;
  return scope.siteId !== undefined && target.siteIds.includes(scope.siteId);
}

export function narrowScope(userScope: Scope, requested: Scope | null, siteBranch: (siteId: ID) => ID | undefined): Scope {
  if (!requested) return userScope;
  if (userScope.type === "company") return requested;
  if (userScope.type === "branch") {
    if (requested.type === "branch" && requested.branchId === userScope.branchId) return requested;
    if (requested.type === "site" && requested.siteId && siteBranch(requested.siteId) === userScope.branchId) return requested;
    return userScope;
  }
  return userScope;
}

export function scopeKey(scope: Scope): string {
  if (scope.type === "company") return "company";
  return scope.type === "branch" ? `branch:${scope.branchId}` : `site:${scope.siteId}`;
}

export function parseScopeKey(key: string): Scope | null {
  if (key === "company") return { type: "company" };
  const [type, id] = key.split(":");
  if (!id) return null;
  if (type === "branch") return { type: "branch", branchId: id };
  if (type === "site") return { type: "site", siteId: id };
  return null;
}
