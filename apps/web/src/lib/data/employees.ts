import { certStatus, formatTenure, guardCompliance, type CertStatus } from "@/lib/domain/employee";
import {
  FIELD_LABEL, SECTION_LABEL, SECTION_SCHEMAS, conductSchema, createEmployeeSchema, maskIdNumber, maskSensitive, qualificationSchema, type SectionKey,
} from "@/lib/domain/employee-schema";
import { can, inScope, ROLE_LABEL } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import type {
  AuditEntry, Branch, ConductRecord, CourseResult, Employee, EmployeeContact, EmployeeDocument, EmployeeStatus, ID, ISODate, ISODateTime,
  LaborContract, Project, Qualification, Site,
} from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, assertSiteInScope, requirePerm } from "./guards";
import { employeesInScope, employeeTarget } from "./scope";
import { courseResultsOf } from "./training-results";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

// ---- kiểu trả về: xem khối Interfaces của Task 1 (EmployeeRow, HistoryRow, ExportRow, EmployeeDetail) ----
export interface EmployeeRow { id: ID; code: string; fullName: string; jobTitle: string; branchId: ID; branchName: string; siteId: ID | null; siteName: string | null; status: EmployeeStatus; hireDate: ISODate; tenure: string; phone: string; certStatus: CertStatus; certExpiry: ISODate | null; missing: string[] }
export interface HistoryRow { id: ID; from: ISODate; to: ISODate | null; siteId: ID; siteName: string; projectName: string; customerName: string; role: "Bảo vệ" | "Chỉ huy"; current: boolean }
export interface ExportRow { id: ID; exportedAt: ISODateTime; exportedByName: string; customerName: string; projectName: string | null }
export interface EmployeeDetail {
  employee: Employee; branch: Branch; site: Site | null; project: Project | null; commanderName: string | null;
  history: HistoryRow[]; emergency: EmployeeContact | null; family: EmployeeContact[];
  guardCert: Qualification | null; otherQualifications: Qualification[]; courses: CourseResult[];
  rewards: ConductRecord[]; disciplines: ConductRecord[]; contracts: LaborContract[] | null;
  compliance: ReturnType<typeof guardCompliance>; isGuard: boolean; documents: EmployeeDocument[]; exports: ExportRow[];
  account: { username: string; roleLabel: string } | null;
  tenure: string; certStatus: CertStatus; idNumberDisplay: string;
  activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { write: boolean; sensitive: boolean; laborContracts: boolean; export: boolean };
}

const pad4 = (n: number) => String(n).padStart(4, "0");
/** Giá trị nhạy cảm không bao giờ ghi nguyên văn vào audit: CCCD che giữa, mã số BHXH che toàn bộ */
const maskAuditValue = (k: string, v: string) => (k === "idNumber" ? maskIdNumber(v) : k === "socialInsuranceNo" ? maskSensitive(v) : v);
const show = (k: string, v: unknown) => (v === null || v === undefined || v === "" ? "(trống)" : `"${maskAuditValue(k, String(v))}"`);
const maskDocument = (d: EmployeeDocument): EmployeeDocument => (d.docType === "id_card" && d.docNo ? { ...d, docNo: maskIdNumber(d.docNo) } : d);

export function isGuardEmployee(db: Db, e: Employee): boolean {
  return db.assignments.some((a) => a.employeeId === e.id) || /bảo vệ|chỉ huy/i.test(e.jobTitle);
}

function latestGuardCert(db: Db, employeeId: ID): Qualification | null {
  return db.qualifications
    .filter((q) => q.employeeId === employeeId && q.qualType === "security_guard_cert")
    .sort((a, b) => (b.expiryDate ?? "").localeCompare(a.expiryDate ?? ""))[0] ?? null;
}

function complianceOf(db: Db, e: Employee, today: ISODate, hideContractNo = true) {
  return guardCompliance({
    employee: e, today, hideContractNo,
    qualifications: db.qualifications.filter((q) => q.employeeId === e.id),
    documents: db.documents.filter((d) => d.employeeId === e.id),
    contracts: db.laborContracts.filter((c) => c.employeeId === e.id),
  });
}

function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  const changed: string[] = [];
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const k of Object.keys(after)) {
    if ((before[k] ?? null) !== (after[k] ?? null)) { changed.push(k); b[k] = before[k] ?? null; a[k] = after[k] ?? null; }
  }
  return { changed, before: b, after: a };
}

function userNames(db: Db): Record<ID, string> {
  return Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));
}

export function listEmployeeRows(ctx: Ctx): EmployeeRow[] {
  requirePerm(ctx, "employee.read");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  return employeesInScope(db, ctx.scope).map((e) => {
    const a = db.assignments.find((x) => x.employeeId === e.id && x.endDate === null);
    const site = a ? db.sites.find((s) => s.id === a.siteId) ?? null : null;
    const guard = isGuardEmployee(db, e);
    const cert = latestGuardCert(db, e.id);
    return {
      id: e.id, code: e.code, fullName: e.fullName, jobTitle: e.jobTitle, branchId: e.branchId,
      branchName: db.branches.find((b) => b.id === e.branchId)?.name ?? "", siteId: site?.id ?? null, siteName: site?.name ?? null,
      status: e.status, hireDate: e.hireDate, tenure: formatTenure(e.hireDate, e.terminationDate ?? today), phone: e.phone,
      certStatus: guard ? certStatus(cert?.expiryDate, today) : "none", certExpiry: cert?.expiryDate ?? null,
      missing: guard && e.status !== "terminated" ? complianceOf(db, e, today).filter((c) => !c.ok).map((c) => c.label) : [],
    };
  });
}

export function getEmployeeDetail(ctx: Ctx, id: ID): EmployeeDetail {
  requirePerm(ctx, "employee.read");
  const e = assertEmployeeInScope(ctx, id);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const current = db.assignments.find((a) => a.employeeId === id && a.endDate === null) ?? null;
  const site = current ? db.sites.find((s) => s.id === current.siteId) ?? null : null;
  const project = current ? db.projects.find((p) => p.id === current.projectId) ?? null : null;
  const commanderAssignment = current ? db.assignments.find((a) => a.siteId === current.siteId && a.endDate === null && a.assignmentRole === "commander" && a.employeeId !== id) : undefined;
  const history: HistoryRow[] = db.assignments
    .filter((a) => a.employeeId === id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .map((a) => {
      const s = db.sites.find((x) => x.id === a.siteId)!;
      const p = db.projects.find((x) => x.id === a.projectId)!;
      return {
        id: a.id, from: a.startDate, to: a.endDate, siteId: s.id, siteName: s.name, projectName: p.name,
        customerName: db.customers.find((c) => c.id === p.customerId)?.name ?? "", role: a.assignmentRole === "commander" ? "Chỉ huy" : "Bảo vệ", current: a.endDate === null,
      };
    });
  const quals = db.qualifications.filter((q) => q.employeeId === id);
  const guardCert = latestGuardCert(db, id);
  const conduct = db.conduct.filter((c) => c.employeeId === id).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  const sensitive = can(ctx.user, "employee.read_sensitive");
  // HĐ lao động cần thêm contract.labor.read (spec Đợt 3 mục 4): kế toán xem được mục nhạy cảm nhưng không thấy HĐ
  const laborContracts = sensitive && can(ctx.user, "contract.labor.read");
  const account = e.userId ? db.users.find((u) => u.id === e.userId) : undefined;
  const names = userNames(db);
  return {
    // Người thiếu employee.read_sensitive: CCCD che giữa, mã số BHXH và số HĐLĐ che toàn bộ – giá trị thật không rời server
    employee: sensitive ? e : { ...e, idNumber: maskIdNumber(e.idNumber), socialInsuranceNo: maskSensitive(e.socialInsuranceNo) }, branch: db.branches.find((b) => b.id === e.branchId)!, site, project,
    commanderName: commanderAssignment ? db.employees.find((x) => x.id === commanderAssignment.employeeId)?.fullName ?? null : null,
    history,
    emergency: db.employeeContacts.find((c) => c.employeeId === id && c.kind === "emergency") ?? null,
    family: db.employeeContacts.filter((c) => c.employeeId === id && c.kind === "family"),
    guardCert, otherQualifications: quals.filter((q) => q.id !== guardCert?.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    courses: courseResultsOf(db, id),
    rewards: conduct.filter((c) => c.kind === "reward"), disciplines: conduct.filter((c) => c.kind === "discipline"),
    contracts: laborContracts ? db.laborContracts.filter((c) => c.employeeId === id).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)) : null,
    compliance: complianceOf(db, e, today, !laborContracts), isGuard: isGuardEmployee(db, e),
    documents: db.documents.filter((d) => d.employeeId === id).map((d) => (sensitive ? d : maskDocument(d))),
    exports: db.exports.filter((x) => x.employeeIds.includes(id)).sort((a, b) => b.exportedAt.localeCompare(a.exportedAt)).map((x) => ({
      id: x.id, exportedAt: x.exportedAt, exportedByName: names[x.exportedBy] ?? x.exportedBy,
      customerName: db.customers.find((c) => c.id === x.customerId)?.name ?? "", projectName: x.projectId ? db.projects.find((p) => p.id === x.projectId)?.name ?? null : null,
    })),
    account: account ? { username: account.username, roleLabel: ROLE_LABEL[account.role] } : null,
    tenure: formatTenure(e.hireDate, e.terminationDate ?? today), certStatus: certStatus(guardCert?.expiryDate, today),
    idNumberDisplay: sensitive ? e.idNumber : maskIdNumber(e.idNumber),
    activity: auditFor(db, "employee", id), userNames: names,
    can: { write: can(ctx.user, "employee.write"), sensitive, laborContracts, export: can(ctx.user, "profile.export") },
  };
}

/** Chỉ nêu mã hồ sơ trùng khi người dùng có quyền xem nhạy cảm và hồ sơ đó nằm trong phạm vi của họ; ngược lại không lộ sự tồn tại của hồ sơ khác. */
function duplicateIdError(ctx: Ctx, idNumber: string, exceptId?: ID): string | null {
  const other = ctx.db.employees.find((x) => x.idNumber === idNumber && x.id !== exceptId);
  if (!other) return null;
  const canName = can(ctx.user, "employee.read_sensitive") && inScope(ctx.user.scope, employeeTarget(ctx.db, other.id));
  return canName ? `Số CCCD này đã có trong hồ sơ ${other.code}` : "Số CCCD này đã có trong hệ thống";
}

export function createEmployee(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "employee.write");
  const parsed = createEmployeeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (!db.branches.some((b) => b.id === v.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh" } };
  if (!inScope(ctx.user.scope, { branchId: v.branchId, siteIds: [] })) throw new ForbiddenError("Bạn chỉ tạo được hồ sơ trong chi nhánh mình phụ trách.");
  const dup = duplicateIdError(ctx, v.idNumber);
  if (dup) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { idNumber: dup } };

  const maxNo = Math.max(0, ...db.employees.map((x) => Number(x.code.slice(2)) || 0));
  const code = `NV${pad4(maxNo + 1)}`;
  const id = nextId("e");
  const employee: Employee = {
    id, code, userId: null, branchId: v.branchId, fullName: v.fullName, gender: v.gender, dob: v.dob, birthPlace: v.birthPlace, hometown: v.hometown,
    ethnicity: v.ethnicity, nationality: v.nationality, idNumber: v.idNumber, idIssueDate: v.idIssueDate, idIssuePlace: v.idIssuePlace,
    socialInsuranceNo: v.socialInsuranceNo, phone: v.phone, email: v.email, permanentAddress: v.permanentAddress, currentAddress: v.currentAddress,
    educationLevel: v.educationLevel, professionalLevel: v.professionalLevel, heightCm: null, weightKg: null, bloodType: null, healthCheckDate: null,
    photoUrl: null, jobTitle: v.jobTitle, hireDate: v.hireDate, terminationDate: null, terminationReason: null, status: "active",
  };
  db.employees.push(employee);
  db.employeeContacts.push({ id: nextId("ec"), employeeId: id, kind: "emergency", relation: v.emergencyRelation, fullName: v.emergencyName, birthYear: null, occupation: null, phone: v.emergencyPhone, address: null });
  for (const f of v.family) db.employeeContacts.push({ id: nextId("ec"), employeeId: id, kind: "family", relation: f.relation, fullName: f.fullName, birthYear: f.birthYear, occupation: f.occupation, phone: null, address: f.address });
  if (v.certDocNo) {
    db.qualifications.push({ id: nextId("q"), employeeId: id, qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: v.certDocNo, issuer: v.certIssuer!, issueDate: v.certIssueDate!, expiryDate: v.certExpiryDate });
  }
  recordAudit(db, { userId: ctx.user.id, action: "employee.create", entityType: "employee", entityId: id, summary: "Tạo hồ sơ", before: null, after: { code, fullName: v.fullName } });
  return { ok: true, data: { id, code } };
}

export const INVALID_SECTION_MESSAGE = "Phần hồ sơ không hợp lệ.";
/** section đến từ client (server action): chỉ nhận khóa có thật trong SECTION_SCHEMAS (không nhận __proto__, constructor...) */
export const isSectionKey = (section: unknown): section is SectionKey => typeof section === "string" && Object.hasOwn(SECTION_SCHEMAS, section);

export function updateEmployeeSection(ctx: Ctx, id: ID, section: SectionKey, raw: unknown): ActionResult {
  requirePerm(ctx, "employee.write");
  if (!isSectionKey(section)) return { ok: false, error: INVALID_SECTION_MESSAGE };
  if (section === "idDocs") requirePerm(ctx, "employee.read_sensitive");
  const e = assertEmployeeInScope(ctx, id);
  const { db } = ctx;
  const parsed = SECTION_SCHEMAS[section].safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const values = parsed.data as Record<string, unknown>;

  if (section === "idDocs") {
    const dup = duplicateIdError(ctx, String(values.idNumber), id);
    if (dup) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { idNumber: dup } };
  }
  if (section === "position" && !db.branches.some((b) => b.id === String(values.branchId))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh" } };
  if (section === "position" && !inScope(ctx.user.scope, { branchId: String(values.branchId), siteIds: [] })) throw new ForbiddenError("Bạn chỉ chuyển hồ sơ trong chi nhánh mình phụ trách.");

  let d: ReturnType<typeof diff>;
  if (section === "emergency") {
    let c = db.employeeContacts.find((x) => x.employeeId === id && x.kind === "emergency");
    d = diff({ emergencyName: c?.fullName, emergencyRelation: c?.relation, emergencyPhone: c?.phone }, values);
    if (d.changed.length) {
      if (!c) { c = { id: nextId("ec"), employeeId: id, kind: "emergency", relation: "", fullName: "", birthYear: null, occupation: null, phone: null, address: null }; db.employeeContacts.push(c); }
      c.fullName = String(values.emergencyName); c.relation = String(values.emergencyRelation); c.phone = String(values.emergencyPhone);
    }
  } else {
    const current = Object.fromEntries(Object.keys(values).map((k) => [k, (e as unknown as Record<string, unknown>)[k]]));
    d = diff(current, values);
    if (d.changed.length) Object.assign(e, values);
  }
  if (!d.changed.length) return { ok: true, data: undefined };
  const fieldText = d.changed.map((k) => `${FIELD_LABEL[k] ?? k} ${show(k, d.before[k])} → ${show(k, d.after[k])}`).join("; ");
  const mask = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? maskAuditValue(k, v) : v]));
  recordAudit(db, { userId: ctx.user.id, action: "employee.update", entityType: "employee", entityId: id, summary: `Sửa ${SECTION_LABEL[section]}: ${fieldText}`, before: mask(d.before), after: mask(d.after) });
  return { ok: true, data: undefined };
}

const QUAL_LABEL = { security_guard_cert: "chứng chỉ nghiệp vụ bảo vệ", degree: "bằng cấp", certificate: "chứng chỉ" } as const;

export function addQualification(ctx: Ctx, employeeId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "employee.write");
  assertEmployeeInScope(ctx, employeeId);
  const parsed = qualificationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const q: Qualification = { id: nextId("q"), employeeId, ...parsed.data };
  ctx.db.qualifications.push(q);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "qualification.create", entityType: "employee", entityId: employeeId, summary: `Thêm ${QUAL_LABEL[q.qualType]}: ${q.name}`, before: null, after: q });
  return { ok: true, data: { id: q.id } };
}

export function updateQualification(ctx: Ctx, employeeId: ID, qualificationId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "employee.write");
  assertEmployeeInScope(ctx, employeeId);
  const q = ctx.db.qualifications.find((x) => x.id === qualificationId && x.employeeId === employeeId);
  if (!q) throw new NotFoundError("Không tìm thấy bằng cấp/chứng chỉ.");
  const parsed = qualificationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const d = diff(q as unknown as Record<string, unknown>, parsed.data);
  if (!d.changed.length) return { ok: true, data: undefined };
  Object.assign(q, parsed.data);
  recordAudit(ctx.db, {
    userId: ctx.user.id, action: "qualification.update", entityType: "employee", entityId: employeeId,
    summary: `Sửa ${QUAL_LABEL[q.qualType]}: ${d.changed.map((k) => `${k === "expiryDate" ? "Ngày hết hạn" : k === "issueDate" ? "Ngày cấp" : k} ${show(k, d.before[k])} → ${show(k, d.after[k])}`).join("; ")}`,
    before: d.before, after: d.after,
  });
  return { ok: true, data: undefined };
}

export function addConduct(ctx: Ctx, employeeId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "employee.write");
  assertEmployeeInScope(ctx, employeeId);
  const parsed = conductSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  if (parsed.data.siteId) {
    if (!ctx.db.sites.some((x) => x.id === parsed.data.siteId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { siteId: "Chọn mục tiêu có trong danh sách" } };
    assertSiteInScope(ctx, parsed.data.siteId);
  }
  const c: ConductRecord = { id: nextId("cd"), employeeId, ...parsed.data };
  ctx.db.conduct.push(c);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "conduct.create", entityType: "employee", entityId: employeeId, summary: `Thêm ${c.kind === "reward" ? "khen thưởng" : "kỷ luật"}: ${c.title}`, before: null, after: c });
  return { ok: true, data: { id: c.id } };
}

const DOC_LABEL: Record<EmployeeDocument["docType"], string> = { id_card: "CCCD", health_check: "Giấy khám sức khỏe", judicial_record: "Lý lịch tư pháp", cv_form: "Bản khai lý lịch", other: "Giấy tờ khác" };
export { DOC_LABEL };

export function removeDocument(ctx: Ctx, employeeId: ID, documentId: ID): ActionResult {
  requirePerm(ctx, "employee.write");
  assertEmployeeInScope(ctx, employeeId);
  const idx = ctx.db.documents.findIndex((d) => d.id === documentId && d.employeeId === employeeId);
  if (idx < 0) throw new NotFoundError("Không tìm thấy giấy tờ.");
  const [doc] = ctx.db.documents.splice(idx, 1);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "document.delete", entityType: "employee", entityId: employeeId, summary: `Xóa giấy tờ: ${DOC_LABEL[doc!.docType]}`, before: maskDocument(doc!), after: null });
  return { ok: true, data: undefined };
}
