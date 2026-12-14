import { fillTemplate, placeholdersOf } from "@/lib/domain/contract";
import { docValuesSchema, generateDocSchema, templateSchema } from "@/lib/domain/dot3-schemas";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { toIsoVn } from "@/lib/domain/time";
import type { AuditEntry, ContractDocument, ContractTemplate, ID, ISODateTime } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { contractDocuments, contractTargetInfo, isTerminatedContract, LABOR_TYPE_LABEL, type ContractTarget, type ContractType } from "./contracts";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface TemplateRow {
  id: ID; code: string; name: string; contractType: ContractType; version: number; status: ContractTemplate["status"];
  placeholderCount: number; createdByName: string; createdAt: ISODateTime; approvedAt: ISODateTime | null; usedCount: number;
}
export interface TemplateDetail {
  template: ContractTemplate; versions: TemplateRow[]; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { edit: boolean; approve: boolean; compose: boolean }; draftOfCode: ID | null;
}
export interface PrefillValue { key: string; label: string; value: string; locked: boolean }

/** Nhãn tiếng Việt cho các khóa hệ thống biết; khóa lạ hiện nguyên tên */
export const PLACEHOLDER_LABEL: Record<string, string> = {
  so_hop_dong: "Số hợp đồng", ngay_ky: "Ngày ký", ten_khach_hang: "Tên khách hàng", dia_chi_khach_hang: "Địa chỉ khách hàng", ma_so_thue: "Mã số thuế",
  ten_cong_ty: "Tên công ty", danh_sach_muc_tieu: "Danh sách mục tiêu", gia_tri_hop_dong: "Giá trị hợp đồng", ngay_hieu_luc: "Ngày hiệu lực", ngay_het_han: "Ngày hết hạn",
  ten_nhan_vien: "Tên nhân viên", ho_ten: "Họ và tên", ngay_sinh: "Ngày sinh", so_cccd: "Số CCCD", muc_luong: "Mức lương", ma_nhan_vien: "Mã nhân viên", chuc_danh: "Chức danh", loai_hop_dong: "Loại hợp đồng",
};
export const placeholderLabel = (k: string) => PLACEHOLDER_LABEL[k] ?? k;

const userName = (db: Db, id: ID | null) => (id ? db.users.find((u) => u.id === id)?.displayName ?? "" : "");
const canManage = (ctx: Ctx) => can(ctx.user, "contract.template.manage");

function row(db: Db, t: ContractTemplate): TemplateRow {
  return {
    id: t.id, code: t.code, name: t.name, contractType: t.contractType, version: t.version, status: t.status, placeholderCount: t.placeholders.length,
    createdByName: userName(db, t.createdBy), createdAt: t.createdAt, approvedAt: t.approvedAt, usedCount: db.contractDocuments.filter((d) => d.templateId === t.id).length,
  };
}

/** Tab Mẫu. Người không quản lý mẫu chỉ thấy mẫu đã duyệt (dùng để soạn) */
export function listTemplates(ctx: Ctx): TemplateRow[] {
  requirePerm(ctx, "contract.read");
  const all = canManage(ctx) || can(ctx.user, "system.admin");
  return ctx.db.contractTemplates.filter((t) => all || t.status === "legal_approved")
    .sort((a, b) => a.code.localeCompare(b.code) || b.version - a.version).map((t) => row(ctx.db, t));
}

export function getTemplate(ctx: Ctx, id: ID): TemplateDetail {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const t = db.contractTemplates.find((x) => x.id === id);
  const all = canManage(ctx) || can(ctx.user, "system.admin");
  if (!t || (!all && t.status !== "legal_approved")) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  const versions = db.contractTemplates.filter((x) => x.code === t.code && (all || x.status === "legal_approved")).sort((a, b) => b.version - a.version);
  return {
    template: t, versions: versions.map((v) => row(db, v)), activity: auditFor(db, "contract_template", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])),
    can: { edit: canManage(ctx), approve: can(ctx.user, "system.admin") && t.status === "draft", compose: t.status === "legal_approved" && can(ctx.user, t.contractType === "service" ? "contract.service.manage" : "contract.labor.manage") },
    draftOfCode: versions.find((v) => v.status === "draft" && v.id !== t.id)?.id ?? null,
  };
}

/**
 * H4: lưu mẫu. Không có id → mẫu mới v1 (mã chưa dùng). Sửa bản nháp → sửa tại chỗ.
 * Sửa mẫu đã duyệt hoặc đã ngừng → tạo phiên bản mới ở trạng thái nháp, bản cũ giữ nguyên.
 */
export function saveTemplateDraft(ctx: Ctx, raw: unknown, id?: ID): ActionResult<{ id: ID; version: number; created: boolean }> {
  requirePerm(ctx, "contract.template.manage");
  const { db } = ctx;
  const base = id ? db.contractTemplates.find((x) => x.id === id) : undefined;
  if (id && !base) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  const parsed = templateSchema.safeParse(base ? { ...(raw as object), code: base.code, contractType: base.contractType } : raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const now = toIsoVn(ctx.now);
  if (base && base.status === "draft") {
    const before = { name: base.name, body: base.body };
    Object.assign(base, { name: v.name, body: v.body, placeholders: placeholdersOf(v.body) });
    recordAudit(db, { userId: ctx.user.id, action: "contract.template.update", entityType: "contract_template", entityId: base.id, summary: `Sửa bản nháp mẫu ${base.code} v${base.version}`, before, after: { name: v.name, body: v.body } });
    return { ok: true, data: { id: base.id, version: base.version, created: false } };
  }
  const sameCode = db.contractTemplates.filter((x) => x.code === v.code);
  if (!base && sameCode.length) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã mẫu đã có. Mở mẫu đó để sửa." } };
  const draft = sameCode.find((x) => x.status === "draft");
  if (draft) return { ok: false, error: `Mẫu ${v.code} đang có bản nháp v${draft.version}. Sửa bản nháp đó.` };
  const t: ContractTemplate = {
    id: nextId("tpl"), code: v.code, contractType: v.contractType, name: v.name, version: Math.max(0, ...sameCode.map((x) => x.version)) + 1, body: v.body,
    placeholders: placeholdersOf(v.body), status: "draft", createdBy: ctx.user.id, createdAt: now, approvedBy: null, approvedAt: null,
  };
  db.contractTemplates.push(t);
  recordAudit(db, { userId: ctx.user.id, action: "contract.template.create", entityType: "contract_template", entityId: t.id,
    summary: base ? `Tạo bản nháp v${t.version} từ mẫu ${t.code} v${base.version}` : `Thêm mẫu ${t.code} v1`, before: null, after: { code: t.code, version: t.version, name: t.name } });
  return { ok: true, data: { id: t.id, version: t.version, created: true } };
}

/** H4: duyệt pháp chế (demo: quản trị). Bản đã duyệt trước đó của cùng mã chuyển sang Ngừng dùng */
export function approveTemplate(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "system.admin");
  const { db } = ctx;
  const t = db.contractTemplates.find((x) => x.id === id);
  if (!t) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  if (t.status !== "draft") return { ok: false, error: "Chỉ duyệt được bản nháp." };
  const retired: ID[] = [];
  for (const old of db.contractTemplates) {
    if (old.code === t.code && old.status === "legal_approved") { old.status = "retired"; retired.push(old.id); }
  }
  t.status = "legal_approved"; t.approvedBy = ctx.user.id; t.approvedAt = toIsoVn(ctx.now);
  recordAudit(db, { userId: ctx.user.id, action: "contract.template.approve", entityType: "contract_template", entityId: id, summary: `Duyệt mẫu ${t.code} v${t.version}`, before: { status: "draft" }, after: { status: "legal_approved", retired } });
  return { ok: true, data: undefined };
}

function approvedTemplate(ctx: Ctx, id: ID): ContractTemplate {
  const t = ctx.db.contractTemplates.find((x) => x.id === id && x.status === "legal_approved");
  if (!t) throw new NotFoundError("Chỉ soạn được từ mẫu đã duyệt pháp chế.");
  return t;
}

/** Giá trị hệ thống biết cho đối tượng; khóa chỉ đọc khi có giá trị */
function systemValues(ctx: Ctx, t: ContractTarget): Record<string, string> {
  const { db } = ctx;
  const company = db.settings.company.name;
  if (t.type === "service") {
    const c = db.serviceContracts.find((x) => x.id === t.id)!;
    const k = db.customers.find((x) => x.id === c.customerId)!;
    const psIds = c.projectIds.length ? new Set(db.projectSites.filter((ps) => c.projectIds.includes(ps.projectId)).map((ps) => ps.siteId)) : null;
    const sites = db.sites.filter((s) => s.customerId === k.id && s.status === "active" && (!psIds || psIds.has(s.id)));
    return {
      so_hop_dong: c.contractNo, ngay_ky: c.signedDate ? formatDate(c.signedDate) : "", ten_khach_hang: k.name, dia_chi_khach_hang: k.address, ma_so_thue: k.taxCode, ten_cong_ty: company,
      danh_sach_muc_tieu: sites.map((s) => `- ${s.code} – ${s.name}`).join("\n"),
      gia_tri_hop_dong: c.valueVnd !== null ? formatVnd(c.valueVnd) : "", ngay_hieu_luc: formatDate(c.effectiveFrom), ngay_het_han: c.effectiveTo ? formatDate(c.effectiveTo) : "",
    };
  }
  const c = db.laborContracts.find((x) => x.id === t.id)!;
  const e = db.employees.find((x) => x.id === c.employeeId)!;
  return {
    so_hop_dong: c.contractNo, ngay_ky: formatDate(c.signedDate), ten_nhan_vien: e.fullName, ho_ten: e.fullName, ngay_sinh: formatDate(e.dob), so_cccd: e.idNumber,
    ma_nhan_vien: e.code, chuc_danh: e.jobTitle, ten_cong_ty: company, loai_hop_dong: LABOR_TYPE_LABEL[c.laborType], ngay_hieu_luc: formatDate(c.effectiveFrom), ngay_het_han: c.effectiveTo ? formatDate(c.effectiveTo) : "",
  };
}

/** H5 bước 2: khóa của mẫu, điền sẵn từ hệ thống (chỉ đọc) hoặc để trống cho người soạn nhập */
export function prefillValues(ctx: Ctx, templateId: ID, target: ContractTarget): PrefillValue[] {
  requirePerm(ctx, "contract.read");
  const t = approvedTemplate(ctx, templateId);
  if (t.contractType !== target.type) throw new NotFoundError("Mẫu không dùng cho loại hợp đồng này.");
  contractTargetInfo(ctx, target);
  const sys = systemValues(ctx, target);
  return t.placeholders.map((key) => {
    const value = sys[key] ?? "";
    return { key, label: placeholderLabel(key), value, locked: value !== "" };
  });
}

/** H5: lưu nháp văn bản soạn từ mẫu. Được lưu khi còn chỗ trống; chỉ chặn ở bước duyệt */
export function generateDocument(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; missing: string[] }> {
  const parsed = generateDocSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  requirePerm(ctx, v.contractType === "service" ? "contract.service.manage" : "contract.labor.manage");
  const target: ContractTarget = { type: v.contractType, id: v.contractId };
  const prefill = prefillValues(ctx, v.templateId, target);
  const { db } = ctx;
  const targetContract = target.type === "service" ? db.serviceContracts.find((x) => x.id === target.id) : db.laborContracts.find((x) => x.id === target.id);
  if (targetContract?.status === "terminated") return { ok: false, error: "Hợp đồng đã chấm dứt, không soạn thêm văn bản." };
  const t = approvedTemplate(ctx, v.templateId);
  const values: Record<string, string> = {};
  for (const p of prefill) values[p.key] = p.locked ? p.value : (v.values[p.key] ?? "").trim();
  const filled = fillTemplate(t.body, values);
  const info = contractTargetInfo(ctx, target);
  const doc: ContractDocument = {
    id: nextId("cd"), contractType: target.type, contractId: target.id, kind: contractDocuments(db, target).some((d) => d.kind === "main" && d.status === "approved") ? "annex" : "main", source: "generated",
    version: Math.max(0, ...contractDocuments(db, target).filter((d) => d.title === t.name).map((d) => d.version)) + 1, title: t.name, file: null,
    contentMarkdown: filled.text, warnings: [], templateId: t.id, filledValues: values, status: "draft", createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now), approvedBy: null, approvedAt: null,
  };
  db.contractDocuments.push(doc);
  recordAudit(db, { userId: ctx.user.id, action: "contract.document.generate", entityType: "contract_document", entityId: doc.id,
    summary: `Soạn "${doc.title}" v${doc.version} cho HĐ ${info.contractNo} từ mẫu ${t.code} v${t.version}${filled.missing.length ? `, còn ${filled.missing.length} chỗ trống` : ""}`, before: null, after: { templateId: t.id, missing: filled.missing } });
  return { ok: true, data: { id: doc.id, missing: filled.missing } };
}

export interface DraftEditData {
  docId: ID; templateId: ID; templateLabel: string; contractType: ContractType; contractId: ID; contractLabel: string; body: string; fields: PrefillValue[];
}

/** Dữ liệu điền tiếp một văn bản nháp đã soạn từ mẫu (H5) */
export function draftForEdit(ctx: Ctx, docId: ID): DraftEditData {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const doc = db.contractDocuments.find((d) => d.id === docId);
  if (!doc || doc.status !== "draft" || doc.source !== "generated" || !doc.templateId) throw new NotFoundError("Không tìm thấy bản nháp.");
  const target: ContractTarget = { type: doc.contractType, id: doc.contractId };
  requirePerm(ctx, target.type === "service" ? "contract.service.manage" : "contract.labor.manage");
  const info = contractTargetInfo(ctx, target);
  if (isTerminatedContract(db, target)) throw new NotFoundError("Hợp đồng đã chấm dứt.");
  const t = db.contractTemplates.find((x) => x.id === doc.templateId);
  if (!t) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  const sys = systemValues(ctx, target);
  const fields: PrefillValue[] = t.placeholders.map((key) => {
    const lockedVal = sys[key] ?? "";
    const locked = lockedVal !== "";
    return { key, label: placeholderLabel(key), value: locked ? lockedVal : (doc.filledValues[key] ?? ""), locked };
  });
  return {
    docId: doc.id, templateId: t.id, templateLabel: `${t.name} (v${t.version})`, contractType: target.type, contractId: target.id,
    contractLabel: `${info.contractNo} · ${info.partyName}`, body: t.body, fields,
  };
}

/** Cập nhật các chỗ điền còn trống của bản nháp văn bản soạn từ mẫu (H5) */
export function updateDraftDocument(ctx: Ctx, docId: ID, rawValues: unknown): ActionResult<{ id: ID; missing: string[] }> {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const doc = db.contractDocuments.find((d) => d.id === docId);
  if (!doc) throw new NotFoundError("Không tìm thấy văn bản.");
  const target: ContractTarget = { type: doc.contractType, id: doc.contractId };
  requirePerm(ctx, target.type === "service" ? "contract.service.manage" : "contract.labor.manage");
  const info = contractTargetInfo(ctx, target);
  if (isTerminatedContract(db, target)) return { ok: false, error: "Hợp đồng đã chấm dứt, không sửa văn bản." };
  if (doc.status !== "draft" || doc.source !== "generated" || !doc.templateId) return { ok: false, error: "Chỉ sửa được bản nháp soạn từ mẫu." };
  const parsed = docValuesSchema.safeParse(rawValues);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const t = db.contractTemplates.find((x) => x.id === doc.templateId);
  if (!t) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  const sys = systemValues(ctx, target);
  const values: Record<string, string> = {};
  for (const key of t.placeholders) {
    const lockedVal = sys[key] ?? "";
    values[key] = lockedVal !== "" ? lockedVal : (parsed.data[key] ?? "").trim();
  }
  const filled = fillTemplate(t.body, values);
  const before = { filledValues: doc.filledValues };
  Object.assign(doc, { filledValues: values, contentMarkdown: filled.text, createdBy: ctx.user.id });
  recordAudit(db, { userId: ctx.user.id, action: "contract.document.update", entityType: "contract_document", entityId: doc.id,
    summary: `Cập nhật bản nháp "${doc.title}" v${doc.version} cho HĐ ${info.contractNo}${filled.missing.length ? `, còn ${filled.missing.length} chỗ trống` : ""}`,
    before, after: { filledValues: values, missing: filled.missing } });
  return { ok: true, data: { id: doc.id, missing: filled.missing } };
}

/** Bước 1 của trang soạn: mẫu đã duyệt theo loại HĐ người dùng được soạn */
export function composeTemplates(ctx: Ctx): { value: ID; label: string; contractType: ContractType }[] {
  requirePerm(ctx, "contract.read");
  return ctx.db.contractTemplates
    .filter((t) => t.status === "legal_approved" && can(ctx.user, t.contractType === "service" ? "contract.service.manage" : "contract.labor.manage"))
    .map((t) => ({ value: t.id, label: `${t.name} (v${t.version})`, contractType: t.contractType }));
}
export function templateBody(ctx: Ctx, id: ID): string {
  requirePerm(ctx, "contract.read");
  return approvedTemplate(ctx, id).body;
}
