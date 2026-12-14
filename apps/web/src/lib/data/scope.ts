import { inScope, scopeKey, type ScopeTarget } from "@/lib/domain/permissions";
import type { AppUser, Employee, ID, Scope, Site } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export function siteBranch(db: Db, siteId: ID): ID | undefined {
  return db.sites.find((s) => s.id === siteId)?.branchId;
}

export function employeeTarget(db: Db, employeeId: ID): ScopeTarget {
  const e = db.employees.find((x) => x.id === employeeId);
  return {
    branchId: e?.branchId ?? "",
    siteIds: db.assignments.filter((a) => a.employeeId === employeeId && a.endDate === null).map((a) => a.siteId),
  };
}

export function siteTarget(db: Db, siteId: ID): ScopeTarget {
  return { branchId: siteBranch(db, siteId) ?? "", siteIds: [siteId] };
}

export function sitesInScope(db: Db, scope: Scope): Site[] {
  return db.sites.filter((s) => inScope(scope, siteTarget(db, s.id)));
}

export function employeesInScope(db: Db, scope: Scope): Employee[] {
  return db.employees.filter((e) => inScope(scope, employeeTarget(db, e.id)));
}

export function scopeOptions(db: Db, user: AppUser): { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }[] {
  const out: { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }[] = [];
  if (user.scope.type === "company") out.push({ key: "company", label: "Toàn công ty", group: "Công ty" });
  for (const b of db.branches) {
    if (user.scope.type === "company" || (user.scope.type === "branch" && user.scope.branchId === b.id)) {
      out.push({ key: scopeKey({ type: "branch", branchId: b.id }), label: b.name, group: "Chi nhánh" });
    }
  }
  for (const s of sitesInScope(db, user.scope)) out.push({ key: scopeKey({ type: "site", siteId: s.id }), label: s.name, group: "Mục tiêu" });
  return out;
}

/** Dự án: chi nhánh quản lý + các mục tiêu đã hoặc đang thuộc dự án (dự án đã kết thúc vẫn xem được) */
export function projectTarget(db: Db, projectId: ID): ScopeTarget {
  return { branchId: db.projects.find((p) => p.id === projectId)?.branchId ?? "", siteIds: db.projectSites.filter((x) => x.projectId === projectId).map((x) => x.siteId) };
}

/** Khách hàng: chi nhánh phụ trách + mọi mục tiêu của KH */
export function customerTarget(db: Db, customerId: ID): ScopeTarget {
  return { branchId: db.customers.find((c) => c.id === customerId)?.branchId ?? "", siteIds: db.sites.filter((s) => s.customerId === customerId).map((s) => s.id) };
}
