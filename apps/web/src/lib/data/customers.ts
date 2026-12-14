import { customerContactSchema, customerCreateSchema, customerLegalSchema, siteCreateSchema } from "@/lib/domain/customer-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import type { AuditEntry, Customer, CustomerContact, ID, ISODateTime, Project, Site } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { customerTarget, projectTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface CustomerRow { id: ID; code: string; name: string; taxCode: string; branchId: ID; branchName: string; activeProjects: number; sites: number; status: Customer["status"]; lastSurvey: { pass: boolean; submittedAt: ISODateTime } | null }
export interface CustomerSurveyRow { invitationId: ID; responseId: ID | null; periodLabel: string; projectName: string; contactName: string; sentAt: ISODateTime; submittedAt: ISODateTime | null; pass: boolean | null; comment: string }
export interface CustomerDetail {
  customer: Customer; branchName: string; contacts: CustomerContact[]; projects: Project[]; sites: Site[]; surveys: CustomerSurveyRow[] | null;
  /** null khi người xem không có quyền sửa khách hàng: nhật ký chứa người liên hệ và thông tin pháp lý */
  activity: AuditEntry[] | null; userNames: Record<ID, string>; can: { write: boolean };
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const branchName = (db: Db, id: ID) => db.branches.find((b) => b.id === id)?.name ?? "";
const writable = (ctx: Ctx, c: Customer) => can(ctx.user, "customer.write") && inScope(ctx.user.scope, customerTarget(ctx.db, c.id));

/** Dự án "sắp triển khai" tự thành "đang chạy" từ ngày bắt đầu; không cần ai bấm */
export const projectStatus = (p: Project, now: Date): Project["status"] => (p.status === "planned" && p.startDate <= toVnDate(now) ? "active" : p.status);

export function findCustomer(ctx: Ctx, id: ID): Customer {
  const c = ctx.db.customers.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy khách hàng.");
  if (!inScope(ctx.user.scope, customerTarget(ctx.db, id))) throw new ForbiddenError();
  return c;
}

/** Chi nhánh người dùng được tạo dữ liệu */
export function branchOptions(ctx: Ctx): { value: ID; label: string }[] {
  return ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
}

function surveysOf(db: Db, customerId: ID): CustomerSurveyRow[] {
  const projects = new Map(db.projects.filter((p) => p.customerId === customerId).map((p) => [p.id, p.name]));
  return db.surveyInvitations.filter((i) => projects.has(i.projectId)).map((i) => {
    const r = db.surveyResponses.find((x) => x.invitationId === i.id);
    return {
      invitationId: i.id, responseId: r?.id ?? null, periodLabel: i.periodLabel, projectName: projects.get(i.projectId)!, contactName: db.contacts.find((c) => c.id === i.customerContactId)?.fullName ?? "",
      sentAt: i.sentAt, submittedAt: r?.submittedAt ?? null, pass: r?.overallPass ?? null, comment: r?.generalComment ?? "",
    };
  }).sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

export function listCustomers(ctx: Ctx): CustomerRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  const sites = sitesInScope(db, ctx.scope);
  return db.customers.filter((c) => inScope(ctx.scope, customerTarget(db, c.id))).map((c) => {
    const last = can(ctx.user, "survey.read") ? surveysOf(db, c.id).filter((s) => s.submittedAt !== null).sort((a, b) => b.submittedAt!.localeCompare(a.submittedAt!))[0] : undefined;
    return {
      id: c.id, code: c.code, name: c.name, taxCode: c.taxCode, branchId: c.branchId, branchName: branchName(db, c.branchId), status: c.status, sites: sites.filter((s) => s.customerId === c.id).length,
      activeProjects: db.projects.filter((p) => p.customerId === c.id && projectStatus(p, ctx.now) === "active").length, lastSurvey: last ? { pass: last.pass!, submittedAt: last.submittedAt! } : null,
    };
  });
}

export function getCustomer(ctx: Ctx, id: ID): CustomerDetail {
  requirePerm(ctx, "site.read");
  const customer = findCustomer(ctx, id);
  const { db } = ctx;
  return {
    customer, branchName: branchName(db, customer.branchId), contacts: db.contacts.filter((c) => c.customerId === id),
    projects: db.projects.filter((p) => p.customerId === id && inScope(ctx.user.scope, projectTarget(db, p.id))).map((p) => ({ ...p, status: projectStatus(p, ctx.now) })).sort((a, b) => b.startDate.localeCompare(a.startDate)),
    sites: sitesInScope(db, ctx.user.scope).filter((s) => s.customerId === id), surveys: can(ctx.user, "survey.read") ? surveysOf(db, id) : null,
    activity: can(ctx.user, "customer.write") ? auditFor(db, "customer", id) : null, userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { write: writable(ctx, customer) },
  };
}

function duplicateTaxCode(db: Db, taxCode: string, exceptId?: ID): string | null {
  const other = db.customers.find((c) => c.taxCode === taxCode && c.id !== exceptId);
  return other ? `Mã số thuế đã có ở ${other.code}` : null;
}

export function createCustomer(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "customer.write");
  const parsed = customerCreateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  if (!branchOptions(ctx).some((b) => b.value === parsed.data.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh trong phạm vi của bạn" } };
  const duplicate = duplicateTaxCode(db, parsed.data.taxCode);
  if (duplicate) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { taxCode: duplicate } };
  const c: Customer = { id: nextId("c"), code: `KH${pad2(db.customers.length + 1)}`, ...parsed.data, status: "active" };
  db.customers.push(c);
  recordAudit(db, { userId: ctx.user.id, action: "customer.create", entityType: "customer", entityId: c.id, summary: `Tạo khách hàng ${c.code} – ${c.name}`, before: null, after: c });
  return { ok: true, data: { id: c.id, code: c.code } };
}

export function updateCustomerLegal(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "customer.write");
  const c = findCustomer(ctx, id);
  const parsed = customerLegalSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const duplicate = duplicateTaxCode(ctx.db, parsed.data.taxCode, id);
  if (duplicate) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { taxCode: duplicate } };
  if (parsed.data.status === "inactive" && ctx.db.projects.some((p) => p.customerId === id && p.status !== "ended")) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { status: "Còn dự án đang chạy, kết thúc dự án trước" } };
  const before = { name: c.name, taxCode: c.taxCode, address: c.address, status: c.status };
  Object.assign(c, parsed.data);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "customer.update", entityType: "customer", entityId: id, summary: "Sửa thông tin pháp lý", before, after: parsed.data });
  return { ok: true, data: undefined };
}

export function addContact(ctx: Ctx, customerId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  const parsed = customerContactSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  if (ctx.db.contacts.some((c) => c.customerId === customerId && c.email.toLowerCase() === parsed.data.email.toLowerCase())) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { email: "Email này đã có trong danh sách" } };
  const contact: CustomerContact = { id: nextId("cc"), customerId, ...parsed.data };
  ctx.db.contacts.push(contact);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contact.create", entityType: "customer", entityId: customerId, summary: `Thêm người liên hệ ${contact.fullName}`, before: null, after: contact });
  return { ok: true, data: { id: contact.id } };
}

export function toggleContactFlag(ctx: Ctx, customerId: ID, contactId: ID, flag: "receiveDailyReport" | "receiveSurvey"): ActionResult<{ value: boolean }> {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  const c = ctx.db.contacts.find((x) => x.id === contactId && x.customerId === customerId);
  if (!c) throw new NotFoundError("Không tìm thấy người liên hệ.");
  const before = { [flag]: c[flag] };
  c[flag] = !c[flag];
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contact.update", entityType: "customer", entityId: customerId, summary: `${c[flag] ? "Bật" : "Tắt"} ${flag === "receiveSurvey" ? "nhận khảo sát" : "nhận báo cáo ngày"} cho ${c.fullName}`, before, after: { [flag]: c[flag] } });
  return { ok: true, data: { value: c[flag] } };
}

export function createSite(ctx: Ctx, customerId: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  const parsed = siteCreateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!branchOptions(ctx).some((b) => b.value === parsed.data.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh trong phạm vi của bạn" } };
  const site: Site = { id: nextId("s"), code: `S${pad2(ctx.db.sites.length + 1)}`, customerId, ...parsed.data, status: "active" };
  ctx.db.sites.push(site);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "site.create", entityType: "customer", entityId: customerId, summary: `Thêm mục tiêu ${site.code} – ${site.name}`, before: null, after: site });
  return { ok: true, data: { id: site.id, code: site.code } };
}
