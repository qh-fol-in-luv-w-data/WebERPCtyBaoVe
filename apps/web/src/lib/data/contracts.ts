import { contractPhase, LABOR_NOTICE_DAYS, reminderDate, type ContractPhase } from "@/lib/domain/contract";
import { extractContractMetadata, type ExtractedContract } from "@/lib/domain/contract-extract";
import { laborContractSchema, serviceContractSchema } from "@/lib/domain/dot3-schemas";
import { docxToMarkdown, DocxError, DOCX_MAX_BYTES } from "@/lib/domain/docx-markdown";
import { searchKey } from "@/lib/domain/markdown";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AuditEntry, ContractDocKind, ContractDocument, ContractFileMeta, ID, ISODate, ISODateTime, LaborContract, ServiceContract } from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, requirePerm } from "./guards";
import { customerTarget, employeeTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type ContractType = "service" | "labor";
export type ContractTab = "dich-vu" | "lao-dong" | "sap-het-han";
export interface ContractTarget { type: ContractType; id: ID }

export const SCAN_MAX_BYTES = 10 * 1024 * 1024;
export const SCAN_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"] as const;
export const LABOR_TYPE_LABEL: Record<LaborContract["laborType"], string> = { indefinite: "Không xác định thời hạn", definite: "Xác định thời hạn", probation: "Thử việc" };
export const SELF_APPROVE_MESSAGE = "Người soạn không tự duyệt được. Nhờ người khác duyệt.";

const EXT_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
export const mimeForExtension = (name: string): string => EXT_MIME[lowerExt(name)] ?? "application/octet-stream";

export interface ContractRow {
  id: ID; type: ContractType; contractNo: string; title: string; partyName: string; effectiveFrom: ISODate; effectiveTo: ISODate | null;
  valueVnd: number | null; phase: ContractPhase; remindOn: ISODate | null; href: string; match: string | null;
}
export interface DocumentRow {
  id: ID; kind: ContractDocKind; source: ContractDocument["source"]; version: number; title: string; file: ContractFileMeta | null; status: ContractDocument["status"];
  hasContent: boolean; hasFileData: boolean; fileMime: string | null; warningCount: number; createdByName: string; createdAt: ISODateTime; approvedByName: string | null; approvedAt: ISODateTime | null;
}
export interface ReminderRow { id: ID; remindOn: ISODate; recipientName: string; sentAt: ISODateTime | null; acknowledgedAt: ISODateTime | null; mine: boolean }
export interface ServiceContractDetail {
  contract: ServiceContract; phase: ContractPhase; remindOn: ISODate | null;
  customer: { id: ID; code: string; name: string; address: string; taxCode: string }; branchName: string; companyName: string;
  projects: { id: ID; code: string; name: string; sites: { id: ID; code: string; name: string }[] }[];
  documents: DocumentRow[]; reminders: ReminderRow[]; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { manage: boolean; activate: boolean; terminate: boolean; edit: boolean; editCore: boolean; addDoc: boolean };
}
export interface LaborContractDetail {
  contract: LaborContract; phase: ContractPhase; remindOn: ISODate | null;
  employee: { id: ID; code: string; name: string; jobTitle: string; status: string }; companyName: string;
  documents: DocumentRow[]; reminders: ReminderRow[]; activity: AuditEntry[]; userNames: Record<ID, string>; can: { manage: boolean; addDoc: boolean };
}
export interface SiblingScanItem { id: ID; title: string; version: number; fileName: string; fileMime: string; fileUrl: string }
export interface DocumentDetail {
  doc: ContractDocument; contract: { type: ContractType; id: ID; contractNo: string; partyName: string; href: string };
  templateName: string | null; missing: string[]; createdByName: string; approvedByName: string | null; activity: AuditEntry[]; userNames: Record<ID, string>;
  hasFileData: boolean; fileMime: string | null; fileUrl: string | null;
  siblingScans: SiblingScanItem[];
  extracted: ExtractedContract | null;
  can: { approve: boolean; approveBlock: string | null; print: boolean; editDraft: boolean };
}
export interface LaborContractRow { id: ID; contractNo: string; laborType: LaborContract["laborType"]; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; phase: ContractPhase; documentCount: number }

const userName = (db: Db, id: ID | null) => (id ? db.users.find((u) => u.id === id)?.displayName ?? "" : "");
const userNames = (db: Db) => Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));

/** Trạng thái hiển thị của HĐ lao động: kho dùng "expired" cũ, quy về luật Q-H3 tính theo ngày */
export function laborPhase(c: LaborContract, today: ISODate): ContractPhase {
  return contractPhase({ status: c.status === "terminated" ? "terminated" : "active", effectiveTo: c.effectiveTo, noticeDays: c.noticeDays || LABOR_NOTICE_DAYS }, today);
}
export const servicePhase = (c: ServiceContract, today: ISODate) => contractPhase(c, today);
export const contractHref = (t: ContractTarget) => `/hop-dong/${t.type === "service" ? "dich-vu" : "lao-dong"}/${t.id}`;
const managePerm = (t: ContractType): "contract.service.manage" | "contract.labor.manage" => (t === "service" ? "contract.service.manage" : "contract.labor.manage");

function serviceVisible(ctx: Ctx, c: ServiceContract): boolean {
  return inScope(ctx.user.scope, customerTarget(ctx.db, c.customerId));
}
function laborVisible(ctx: Ctx, c: LaborContract): boolean {
  return inScope(ctx.user.scope, employeeTarget(ctx.db, c.employeeId));
}

function findService(ctx: Ctx, id: ID): ServiceContract {
  requirePerm(ctx, "contract.service.read");
  const c = ctx.db.serviceContracts.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy hợp đồng dịch vụ.");
  if (!serviceVisible(ctx, c)) throw new ForbiddenError();
  return c;
}
function findLabor(ctx: Ctx, id: ID): LaborContract {
  requirePerm(ctx, "contract.labor.read");
  const c = ctx.db.laborContracts.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy hợp đồng lao động.");
  if (!laborVisible(ctx, c)) throw new ForbiddenError();
  return c;
}
export function isTerminatedContract(db: Db, t: ContractTarget): boolean {
  return t.type === "service"
    ? db.serviceContracts.find((x) => x.id === t.id)?.status === "terminated"
    : db.laborContracts.find((x) => x.id === t.id)?.status === "terminated";
}
/** Kiểm quyền đọc đối tượng của văn bản; trả số HĐ và tên bên kia */
function targetInfo(ctx: Ctx, t: ContractTarget): { contractNo: string; partyName: string } {
  if (t.type === "service") {
    const c = findService(ctx, t.id);
    return { contractNo: c.contractNo, partyName: ctx.db.customers.find((x) => x.id === c.customerId)?.name ?? "" };
  }
  const c = findLabor(ctx, t.id);
  const e = ctx.db.employees.find((x) => x.id === c.employeeId);
  return { contractNo: c.contractNo, partyName: e ? `${e.code} · ${e.fullName}` : "" };
}

function hasExternalFileStorage(): boolean {
  return Boolean((process.env.S3_BUCKET?.trim() && process.env.S3_ENDPOINT?.trim()) || process.env.STORAGE_DIR?.trim());
}

function docsOf(db: Db, t: ContractTarget): ContractDocument[] {
  return db.contractDocuments.filter((d) => d.contractType === t.type && d.contractId === t.id);
}
function documentRow(db: Db, d: ContractDocument): DocumentRow {
  const stored = db.contractFiles[d.id];
  const fileAvailable = Boolean(stored) || (Boolean(d.file) && hasExternalFileStorage());
  return {
    id: d.id, kind: d.kind, source: d.source, version: d.version, title: d.title, file: d.file, status: d.status, hasContent: d.contentMarkdown !== null,
    hasFileData: fileAvailable, fileMime: stored?.mime ?? (fileAvailable && d.file ? mimeForExtension(d.file.name) : null),
    warningCount: d.warnings.length, createdByName: userName(db, d.createdBy), createdAt: d.createdAt, approvedByName: d.approvedBy ? userName(db, d.approvedBy) : null, approvedAt: d.approvedAt,
  };
}
function documentRows(db: Db, t: ContractTarget): DocumentRow[] {
  return docsOf(db, t).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "main" ? -1 : 1) || a.title.localeCompare(b.title, "vi") || b.version - a.version).map((d) => documentRow(db, d));
}
function reminderRows(ctx: Ctx, t: ContractTarget): ReminderRow[] {
  const { db } = ctx;
  return db.contractReminders.filter((r) => r.contractType === t.type && r.contractId === t.id).sort((a, b) => b.remindOn.localeCompare(a.remindOn)).map((r) => ({
    id: r.id, remindOn: r.remindOn, recipientName: userName(db, r.recipientUserId), sentAt: db.outbox.find((m) => m.id === r.outboxId)?.createdAt ?? null,
    acknowledgedAt: r.acknowledgedAt, mine: r.recipientUserId === ctx.user.id,
  }));
}

/** Dòng trùng câu tìm trong nội dung (đã bỏ ký hiệu Markdown) để hiện ngữ cảnh */
function matchLine(content: string, key: string): string | null {
  for (const raw of content.split("\n")) {
    const line = raw.replace(/^[#>\s-]*|\*|\\|\|/g, " ").replace(/\s+/g, " ").trim();
    if (line && searchKey(line).includes(key)) return line.length > 140 ? `${line.slice(0, 137)}…` : line;
  }
  return null;
}
function search(db: Db, t: ContractTarget, haystack: string[], key: string): { hit: boolean; match: string | null } {
  if (!key) return { hit: true, match: null };
  if (haystack.some((s) => searchKey(s).includes(key))) return { hit: true, match: null };
  for (const d of docsOf(db, t)) {
    if (!d.contentMarkdown) continue;
    const m = matchLine(d.contentMarkdown, key);
    if (m) return { hit: true, match: m };
  }
  return { hit: false, match: null };
}

/**
 * Kho hợp đồng (H6, H8). Dòng HĐ lao động chỉ có khi người dùng có contract.labor.read, kể cả khi tìm kiếm.
 * Tìm không phân biệt dấu theo số HĐ, tên bên kia và nội dung Markdown của văn bản.
 */
export function listContracts(ctx: Ctx, { tab, q = "" }: { tab: ContractTab; q?: string }): ContractRow[] {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const today = toVnDate(ctx.now), key = searchKey(q.trim()).replace(/\s+/g, " ");
  const canService = can(ctx.user, "contract.service.read"), canLabor = can(ctx.user, "contract.labor.read");
  if (tab === "lao-dong" && !canLabor) throw new ForbiddenError();
  if (tab === "dich-vu" && !canService) throw new ForbiddenError();
  const rows: ContractRow[] = [];
  if (canService && tab !== "lao-dong") {
    for (const c of db.serviceContracts) {
      if (!inScope(ctx.scope, customerTarget(db, c.customerId))) continue;
      const customer = db.customers.find((x) => x.id === c.customerId);
      const t: ContractTarget = { type: "service", id: c.id };
      const s = search(db, t, [c.contractNo, c.title, customer?.name ?? "", customer?.code ?? ""], key);
      if (!s.hit) continue;
      rows.push({ id: c.id, type: "service", contractNo: c.contractNo, title: c.title, partyName: customer?.name ?? "", effectiveFrom: c.effectiveFrom, effectiveTo: c.effectiveTo,
        valueVnd: c.valueVnd, phase: servicePhase(c, today), remindOn: reminderDate(c.effectiveTo, c.noticeDays), href: contractHref(t), match: s.match });
    }
  }
  if (canLabor && tab !== "dich-vu") {
    for (const c of db.laborContracts) {
      if (!inScope(ctx.scope, employeeTarget(db, c.employeeId))) continue;
      const e = db.employees.find((x) => x.id === c.employeeId);
      const t: ContractTarget = { type: "labor", id: c.id };
      const s = search(db, t, [c.contractNo, e?.fullName ?? "", e?.code ?? ""], key);
      if (!s.hit) continue;
      rows.push({ id: c.id, type: "labor", contractNo: c.contractNo, title: `HĐLĐ ${LABOR_TYPE_LABEL[c.laborType].toLowerCase()}`, partyName: e ? `${e.code} · ${e.fullName}` : "",
        effectiveFrom: c.effectiveFrom, effectiveTo: c.effectiveTo, valueVnd: null, phase: laborPhase(c, today), remindOn: reminderDate(c.effectiveTo, c.noticeDays || LABOR_NOTICE_DAYS), href: contractHref(t), match: s.match });
    }
  }
  const out = tab === "sap-het-han" ? rows.filter((r) => r.phase === "expiring") : rows;
  return tab === "sap-het-han"
    ? out.sort((a, b) => (a.effectiveTo ?? "").localeCompare(b.effectiveTo ?? ""))
    : out.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || a.contractNo.localeCompare(b.contractNo));
}

export function getServiceContract(ctx: Ctx, id: ID): ServiceContractDetail {
  const c = findService(ctx, id);
  const { db } = ctx;
  const customer = db.customers.find((x) => x.id === c.customerId)!;
  const t: ContractTarget = { type: "service", id };
  const manage = can(ctx.user, "contract.service.manage");
  const hasApprovedMain = docsOf(db, t).some((d) => d.kind === "main" && d.status === "approved");
  return {
    contract: c, phase: servicePhase(c, toVnDate(ctx.now)), remindOn: reminderDate(c.effectiveTo, c.noticeDays),
    customer: { id: customer.id, code: customer.code, name: customer.name, address: customer.address, taxCode: customer.taxCode },
    branchName: db.branches.find((b) => b.id === customer.branchId)?.name ?? "", companyName: db.settings.company.name,
    projects: db.projects.filter((p) => c.projectIds.includes(p.id)).map((p) => {
      const siteIds = new Set(db.projectSites.filter((ps) => ps.projectId === p.id).map((ps) => ps.siteId));
      return {
        id: p.id, code: p.code, name: p.name,
        sites: db.sites.filter((s) => siteIds.has(s.id)).map((s) => ({ id: s.id, code: s.code, name: s.name })),
      };
    }),
    documents: documentRows(db, t), reminders: reminderRows(ctx, t), activity: auditFor(db, "service_contract", id), userNames: userNames(db),
    can: { manage, activate: manage && c.status === "draft" && hasApprovedMain, terminate: manage && c.status === "active", edit: manage && c.status !== "terminated", editCore: manage && c.status === "draft", addDoc: manage && c.status !== "terminated" },
  };
}

export function getLaborContract(ctx: Ctx, id: ID): LaborContractDetail {
  const c = findLabor(ctx, id);
  const { db } = ctx;
  const e = db.employees.find((x) => x.id === c.employeeId)!;
  const t: ContractTarget = { type: "labor", id };
  const manage = can(ctx.user, "contract.labor.manage");
  return {
    contract: c, phase: laborPhase(c, toVnDate(ctx.now)), remindOn: reminderDate(c.effectiveTo, c.noticeDays || LABOR_NOTICE_DAYS),
    employee: { id: e.id, code: e.code, name: e.fullName, jobTitle: e.jobTitle, status: e.status }, companyName: db.settings.company.name,
    documents: documentRows(db, t), reminders: reminderRows(ctx, t), activity: auditFor(db, "labor_contract", id), userNames: userNames(db),
    can: { manage, addDoc: manage && c.status !== "terminated" },
  };
}

/** Thêm hoặc sửa HĐ dịch vụ. HĐ mới ở trạng thái Nháp; bỏ trống dự án thì gắn mọi dự án của khách hàng */
export function saveServiceContract(ctx: Ctx, raw: unknown, id?: ID): ActionResult<{ id: ID }> {
  requirePerm(ctx, "contract.service.manage");
  const { db } = ctx;
  const existing = id ? findService(ctx, id) : null;
  if (existing?.status === "terminated") return { ok: false, error: "Hợp đồng đã chấm dứt, không sửa được." };
  const parsed = serviceContractSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const customer = db.customers.find((x) => x.id === v.customerId);
  if (!customer || !inScope(ctx.user.scope, customerTarget(db, customer.id))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { customerId: "Chọn khách hàng trong phạm vi của bạn" } };
  if (existing && existing.customerId !== v.customerId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { customerId: "Không đổi khách hàng của hợp đồng đã tạo" } };
  if (existing?.status === "active") {
    const sameProjects = v.projectIds.length === 0 || JSON.stringify([...v.projectIds].sort()) === JSON.stringify([...existing.projectIds].sort());
    const coreChanged = v.contractNo !== existing.contractNo || v.signedDate !== existing.signedDate
      || v.effectiveFrom !== existing.effectiveFrom || v.effectiveTo !== existing.effectiveTo || v.valueVnd !== existing.valueVnd || !sameProjects;
    if (coreChanged) {
      return { ok: false, error: "Hợp đồng đang hiệu lực không sửa trực tiếp số hợp đồng, khách hàng, thời hạn hay giá trị. Lập phụ lục để thay đổi." };
    }
    const before = { title: existing.title, autoRenew: existing.autoRenew, noticeDays: existing.noticeDays };
    Object.assign(existing, { title: v.title, autoRenew: v.autoRenew, noticeDays: v.noticeDays });
    recordAudit(db, { userId: ctx.user.id, action: "contract.service.update", entityType: "service_contract", entityId: existing.id, summary: `Cập nhật thông tin gia hạn HĐ ${existing.contractNo}`, before, after: { title: existing.title, autoRenew: existing.autoRenew, noticeDays: existing.noticeDays } });
    return { ok: true, data: { id: existing.id } };
  }
  if (db.serviceContracts.some((c) => c.contractNo.toLowerCase() === v.contractNo.toLowerCase() && c.id !== existing?.id)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { contractNo: "Số hợp đồng đã có" } };
  }
  const own = db.projects.filter((p) => p.customerId === customer.id).map((p) => p.id);
  if (v.projectIds.some((p) => !own.includes(p))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { projectIds: "Dự án không thuộc khách hàng này" } };
  const fields = { contractNo: v.contractNo, title: v.title, customerId: v.customerId, projectIds: v.projectIds.length ? v.projectIds : own, signedDate: v.signedDate,
    effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo, valueVnd: v.valueVnd, autoRenew: v.autoRenew, noticeDays: v.noticeDays };
  if (existing) {
    const before = { ...existing };
    Object.assign(existing, fields);
    recordAudit(db, { userId: ctx.user.id, action: "contract.service.update", entityType: "service_contract", entityId: existing.id, summary: `Sửa HĐ dịch vụ ${existing.contractNo}`, before, after: { ...existing } });
    return { ok: true, data: { id: existing.id } };
  }
  const sc: ServiceContract = { id: nextId("sc"), status: "draft", ...fields };
  db.serviceContracts.push(sc);
  recordAudit(db, { userId: ctx.user.id, action: "contract.service.create", entityType: "service_contract", entityId: sc.id, summary: `Thêm HĐ dịch vụ ${sc.contractNo} (nháp)`, before: null, after: sc });
  return { ok: true, data: { id: sc.id } };
}

/** Đưa HĐ nháp vào hiệu lực (cần văn bản chính đã duyệt) hoặc chấm dứt HĐ đang hiệu lực */
export function setServiceContractStatus(ctx: Ctx, id: ID, status: "active" | "terminated"): ActionResult {
  requirePerm(ctx, "contract.service.manage");
  const c = findService(ctx, id);
  if (status === "active") {
    if (c.status !== "draft") return { ok: false, error: "Chỉ hợp đồng nháp mới đưa vào hiệu lực." };
    if (!docsOf(ctx.db, { type: "service", id }).some((d) => d.kind === "main" && d.status === "approved")) return { ok: false, error: "Cần văn bản hợp đồng chính đã duyệt trước khi đưa vào hiệu lực." };
  } else if (c.status !== "active") return { ok: false, error: "Chỉ chấm dứt được hợp đồng đang hiệu lực." };
  const before = c.status;
  c.status = status;
  recordAudit(ctx.db, { userId: ctx.user.id, action: status === "active" ? "contract.service.activate" : "contract.service.terminate", entityType: "service_contract", entityId: id,
    summary: `${status === "active" ? "Đưa vào hiệu lực" : "Chấm dứt"} HĐ ${c.contractNo}`, before: { status: before }, after: { status } });
  return { ok: true, data: undefined };
}

export interface UploadMeta { title: string; kind: ContractDocKind }
function checkMeta(meta: UploadMeta): string | null {
  const t = meta.title.trim();
  if (t.length < 3 || t.length > 150) return "Tên văn bản từ 3 đến 150 ký tự.";
  if (meta.kind !== "main" && meta.kind !== "annex") return "Chọn loại văn bản.";
  return null;
}
function nextVersion(db: Db, t: ContractTarget, title: string): number {
  return Math.max(0, ...docsOf(db, t).filter((d) => d.title === title).map((d) => d.version)) + 1;
}
function pushUpload(ctx: Ctx, t: ContractTarget, info: { contractNo: string }, d: Omit<ContractDocument, "id" | "contractType" | "contractId" | "version" | "createdBy" | "createdAt" | "approvedBy" | "approvedAt" | "status" | "templateId" | "filledValues">): ContractDocument {
  const now = toIsoVn(ctx.now);
  const doc: ContractDocument = { ...d, id: nextId("cd"), contractType: t.type, contractId: t.id, version: nextVersion(ctx.db, t, d.title), templateId: null, filledValues: {},
    status: "approved", createdBy: ctx.user.id, createdAt: now, approvedBy: ctx.user.id, approvedAt: now };
  ctx.db.contractDocuments.push(doc);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contract.document.upload", entityType: t.type === "service" ? "service_contract" : "labor_contract", entityId: t.id,
    summary: `Tải lên "${doc.title}" v${doc.version} cho HĐ ${info.contractNo}`, before: null, after: { id: doc.id, source: doc.source, file: doc.file } });
  return doc;
}
const lowerExt = (name: string) => { const i = name.lastIndexOf("."); return i < 0 ? "" : name.slice(i).toLowerCase(); };

/** H1: tải Word lên → chuyển sang Markdown để xem và tìm. Văn bản tải lên là bản đã ký nên ghi nhận ngay. */
export function uploadWord(ctx: Ctx, t: ContractTarget, file: { name: string; bytes: Buffer }, meta: UploadMeta): ActionResult<{ id: ID; warnings: string[] }> {
  requirePerm(ctx, managePerm(t.type));
  const info = targetInfo(ctx, t);
  if (isTerminatedContract(ctx.db, t)) return { ok: false, error: "Hợp đồng đã chấm dứt, không tải thêm văn bản." };
  const bad = checkMeta(meta);
  if (bad) return { ok: false, error: bad };
  if (lowerExt(file.name) !== ".docx") return { ok: false, error: "Chỉ nhận tệp Word dạng .docx. Tệp .doc cũ cần lưu lại thành .docx trước." };
  if (file.bytes.length > DOCX_MAX_BYTES) return { ok: false, error: "Tệp Word tối đa 5 MB." };
  let converted: { markdown: string; warnings: string[] };
  try { converted = docxToMarkdown(file.bytes); } catch (e) {
    if (e instanceof DocxError) return { ok: false, error: e.message };
    return { ok: false, error: "Không đọc được tệp Word. Kiểm tra tệp có mở được trong Word không." };
  }
  const doc = pushUpload(ctx, t, info, { kind: meta.kind, source: "upload_word", title: meta.title.trim(), file: { name: file.name, sizeBytes: file.bytes.length, sha256: sha256Hex(file.bytes) },
    contentMarkdown: converted.markdown, warnings: converted.warnings });
  ctx.db.contractFiles[doc.id] = { name: file.name, mime: mimeForExtension(file.name), bytes: Buffer.from(file.bytes) };
  return { ok: true, data: { id: doc.id, warnings: doc.warnings } };
}

/** H2: lưu thông tin + tệp bản scan (PDF/ảnh) để mở xem và đối chiếu; không đọc chữ trong bản scan */
export function uploadScan(ctx: Ctx, t: ContractTarget, file: { name: string; bytes: Buffer }, meta: UploadMeta): ActionResult<{ id: ID }> {
  requirePerm(ctx, managePerm(t.type));
  const info = targetInfo(ctx, t);
  if (isTerminatedContract(ctx.db, t)) return { ok: false, error: "Hợp đồng đã chấm dứt, không tải thêm văn bản." };
  const bad = checkMeta(meta);
  if (bad) return { ok: false, error: bad };
  if (!(SCAN_EXTENSIONS as readonly string[]).includes(lowerExt(file.name))) return { ok: false, error: "Bản scan nhận PDF, JPG hoặc PNG." };
  if (file.bytes.length === 0) return { ok: false, error: "Tệp rỗng." };
  if (file.bytes.length > SCAN_MAX_BYTES) return { ok: false, error: "Bản scan tối đa 10 MB." };
  const doc = pushUpload(ctx, t, info, { kind: meta.kind, source: "upload_scan", title: meta.title.trim(), file: { name: file.name, sizeBytes: file.bytes.length, sha256: sha256Hex(file.bytes) },
    contentMarkdown: null, warnings: [] });
  ctx.db.contractFiles[doc.id] = { name: file.name, mime: mimeForExtension(file.name), bytes: Buffer.from(file.bytes) };
  return { ok: true, data: { id: doc.id } };
}

/** Chỗ điền còn trống trong nội dung đã điền */
export function missingPlaceholders(content: string | null): string[] {
  return content ? [...new Set([...content.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/g)].map((m) => m[1]!))] : [];
}

export function getDocument(ctx: Ctx, id: ID): DocumentDetail {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const doc = db.contractDocuments.find((d) => d.id === id);
  if (!doc) throw new NotFoundError("Không tìm thấy văn bản.");
  const t: ContractTarget = { type: doc.contractType, id: doc.contractId };
  const info = targetInfo(ctx, t);
  const missing = missingPlaceholders(doc.contentMarkdown);
  const manage = can(ctx.user, managePerm(t.type));
  const terminated = isTerminatedContract(db, t);
  const approveBlock = doc.status !== "draft" ? null
    : terminated ? "Hợp đồng đã chấm dứt, không duyệt văn bản."
    : !manage ? "Bạn không có quyền duyệt văn bản này."
    : doc.createdBy === ctx.user.id ? SELF_APPROVE_MESSAGE
    : missing.length ? missingMessage(missing) : null;
  const tpl = doc.templateId ? db.contractTemplates.find((x) => x.id === doc.templateId) : undefined;
  const stored = db.contractFiles[doc.id];
  const extEnabled = hasExternalFileStorage();
  const docFileAvailable = Boolean(stored) || (Boolean(doc.file) && extEnabled);
  const siblingScans: SiblingScanItem[] = docsOf(db, t)
    .filter((x) => x.id !== doc.id && x.source === "upload_scan" && (Boolean(db.contractFiles[x.id]) || (Boolean(x.file) && extEnabled)))
    .sort((a, b) => b.version - a.version)
    .map((x) => {
      const f = db.contractFiles[x.id];
      const fileName = f?.name ?? x.file?.name ?? x.id;
      const fileMime = f?.mime ?? mimeForExtension(fileName);
      return { id: x.id, title: x.title, version: x.version, fileName, fileMime, fileUrl: `/api/hop-dong/tep/${encodeURIComponent(x.id)}` };
    });
  const extracted = doc.source === "upload_word" && doc.contentMarkdown ? extractContractMetadata(doc.contentMarkdown, doc.file?.name) : null;
  return {
    doc, contract: { type: t.type, id: t.id, ...info, href: contractHref(t) }, templateName: tpl ? `${tpl.name} (v${tpl.version})` : null, missing,
    createdByName: userName(db, doc.createdBy), approvedByName: doc.approvedBy ? userName(db, doc.approvedBy) : null,
    activity: auditFor(db, "contract_document", id), userNames: userNames(db),
    hasFileData: docFileAvailable,
    fileMime: stored?.mime ?? (docFileAvailable && doc.file ? mimeForExtension(doc.file.name) : null),
    fileUrl: docFileAvailable ? `/api/hop-dong/tep/${encodeURIComponent(doc.id)}` : null,
    siblingScans,
    extracted,
    can: {
      approve: doc.status === "draft" && manage && !terminated,
      approveBlock,
      print: doc.status === "approved" && doc.contentMarkdown !== null && missing.length === 0,
      editDraft: doc.status === "draft" && doc.source === "generated" && doc.templateId !== null && manage && !terminated,
    },
  };
}

/** Đọc tệp gốc đã lưu (scan hoặc Word) cho API /api/hop-dong/tep/[id]; giữ nguyên ranh giới quyền và phạm vi */
export function getDocumentFile(ctx: Ctx, id: ID): { name: string; mime: string; bytes: Buffer; isScan: boolean } {
  const d = getDocument(ctx, id);
  const stored = ctx.db.contractFiles[id];
  if (!stored) throw new NotFoundError("Không tìm thấy tệp gốc của văn bản này.");
  return { name: stored.name, mime: stored.mime, bytes: stored.bytes, isScan: d.doc.source === "upload_scan" };
}

/** Thêm HĐ lao động mới hoặc HĐ lao động cũ cần đưa lên kho */
export function createLaborContract(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "contract.labor.manage");
  const { db } = ctx;
  const parsed = laborContractSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const emp = db.employees.find((x) => x.id === v.employeeId);
  if (!emp || !inScope(ctx.user.scope, employeeTarget(db, emp.id))) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chọn nhân viên trong phạm vi của bạn" } };
  }
  if (db.laborContracts.some((c) => c.contractNo.toLowerCase() === v.contractNo.toLowerCase())) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { contractNo: "Số hợp đồng đã có" } };
  }
  const lc: LaborContract = {
    id: nextId("lc"), contractNo: v.contractNo, employeeId: v.employeeId, laborType: v.laborType,
    signedDate: v.signedDate, effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo,
    noticeDays: v.noticeDays, status: "active",
  };
  db.laborContracts.push(lc);
  recordAudit(db, { userId: ctx.user.id, action: "contract.labor.create", entityType: "labor_contract", entityId: lc.id,
    summary: `Thêm HĐ lao động ${lc.contractNo} (${emp.code} · ${emp.fullName})`, before: null, after: lc });
  return { ok: true, data: { id: lc.id } };
}

export const missingMessage = (keys: string[]) => `Còn ${keys.length} chỗ chưa điền: ${keys.map((k) => `{{${k}}}`).join(", ")}`;

/** H5: duyệt văn bản soạn từ mẫu. Người duyệt khác người soạn, không còn chỗ trống */
export function approveDocument(ctx: Ctx, id: ID): ActionResult {
  const d = getDocument(ctx, id);
  requirePerm(ctx, managePerm(d.contract.type));
  if (isTerminatedContract(ctx.db, { type: d.contract.type, id: d.contract.id })) return { ok: false, error: "Hợp đồng đã chấm dứt, không duyệt văn bản." };
  if (d.doc.status !== "draft") return { ok: false, error: "Văn bản đã duyệt." };
  if (d.doc.createdBy === ctx.user.id) return { ok: false, error: SELF_APPROVE_MESSAGE };
  if (d.missing.length) return { ok: false, error: missingMessage(d.missing) };
  const doc = d.doc;
  doc.status = "approved"; doc.approvedBy = ctx.user.id; doc.approvedAt = toIsoVn(ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contract.document.approve", entityType: "contract_document", entityId: id, summary: `Duyệt "${doc.title}" v${doc.version} của HĐ ${d.contract.contractNo}`, before: { status: "draft" }, after: { status: "approved" } });
  return { ok: true, data: undefined };
}

/** Tab "Hợp đồng dịch vụ" của trang khách hàng (H9). null khi không có quyền xem HĐ dịch vụ */
export function contractsOfCustomer(ctx: Ctx, customerId: ID): ContractRow[] | null {
  if (!can(ctx.user, "contract.service.read")) return null;
  const scoped = { ...ctx, scope: ctx.user.scope };
  return listContracts(scoped, { tab: "dich-vu" }).filter((r) => ctx.db.serviceContracts.find((c) => c.id === r.id)?.customerId === customerId);
}

/** Phần Hợp đồng lao động trong hồ sơ nhân viên. Cần cả quyền xem thông tin nhạy cảm lẫn quyền xem HĐ lao động (spec mục 4, H8) */
export function laborContractsOf(ctx: Ctx, employeeId: ID): LaborContractRow[] {
  requirePerm(ctx, "employee.read_sensitive");
  requirePerm(ctx, "contract.labor.read");
  assertEmployeeInScope(ctx, employeeId);
  const today = toVnDate(ctx.now);
  return ctx.db.laborContracts.filter((c) => c.employeeId === employeeId).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)).map((c) => ({
    id: c.id, contractNo: c.contractNo, laborType: c.laborType, signedDate: c.signedDate, effectiveFrom: c.effectiveFrom, effectiveTo: c.effectiveTo,
    phase: laborPhase(c, today), documentCount: docsOf(ctx.db, { type: "labor", id: c.id }).length,
  }));
}

/** Lựa chọn HĐ cho trang soạn từ mẫu: chỉ HĐ trong phạm vi và quyền */
export function contractOptions(ctx: Ctx, type: ContractType): { value: ID; label: string }[] {
  if (!can(ctx.user, managePerm(type))) return [];
  const rows = listContracts(ctx, { tab: type === "service" ? "dich-vu" : "lao-dong" }).filter((r) => r.phase !== "terminated" && r.phase !== "expired");
  return rows.map((r) => ({ value: r.id, label: `${r.contractNo} · ${r.partyName}` }));
}

/** Khách hàng trong phạm vi để gắn HĐ dịch vụ */
export function customerOptions(ctx: Ctx): { value: ID; label: string }[] {
  requirePerm(ctx, "contract.service.manage");
  return ctx.db.customers.filter((c) => c.status === "active" && inScope(ctx.user.scope, customerTarget(ctx.db, c.id))).map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }));
}

export function employeeContractOptions(ctx: Ctx): { value: ID; label: string }[] {
  requirePerm(ctx, "contract.labor.manage");
  return ctx.db.employees
    .filter((e) => e.status !== "terminated" && inScope(ctx.user.scope, employeeTarget(ctx.db, e.id)))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` }));
}

export { targetInfo as contractTargetInfo, docsOf as contractDocuments };
