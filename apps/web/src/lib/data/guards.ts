import { can, inScope, type Permission } from "@/lib/domain/permissions";
import type { Employee, ID, Site } from "@/lib/domain/types";
import { ForbiddenError, NotFoundError } from "./errors";
import { employeeTarget, siteTarget } from "./scope";
import type { Ctx } from "./types";

export function requirePerm(ctx: Ctx, perm: Permission): void {
  if (!can(ctx.user, perm)) throw new ForbiddenError();
}

export function assertEmployeeInScope(ctx: Ctx, id: ID): Employee {
  const e = ctx.db.employees.find((x) => x.id === id);
  if (!e) throw new NotFoundError("Không tìm thấy hồ sơ nhân viên.");
  if (!inScope(ctx.user.scope, employeeTarget(ctx.db, id))) throw new ForbiddenError();
  return e;
}

export function assertSiteInScope(ctx: Ctx, siteId: ID): Site {
  const s = ctx.db.sites.find((x) => x.id === siteId);
  if (!s) throw new NotFoundError("Không tìm thấy mục tiêu.");
  if (!inScope(ctx.user.scope, siteTarget(ctx.db, siteId))) throw new ForbiddenError();
  return s;
}
