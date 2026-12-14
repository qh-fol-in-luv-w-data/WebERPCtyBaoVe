import { inScope } from "@/lib/domain/permissions";
import { buildValidXlsx, parseCsvRows, parseXlsxRows, SpreadsheetError } from "@/lib/domain/spreadsheet";
import { isRealDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import { recordAudit } from "./audit";
import { createEmployee } from "./employees";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";

export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 200;

export interface ImportColumnSpec {
  key: string;
  header: string;
  required: boolean;
}

export const EMPLOYEE_IMPORT_COLUMNS: readonly ImportColumnSpec[] = [
  { key: "fullName", header: "Họ và tên", required: true },
  { key: "gender", header: "Giới tính", required: true },
  { key: "dob", header: "Ngày sinh", required: true },
  { key: "birthPlace", header: "Nơi sinh", required: true },
  { key: "hometown", header: "Quê quán", required: true },
  { key: "ethnicity", header: "Dân tộc", required: true },
  { key: "nationality", header: "Quốc tịch", required: true },
  { key: "idNumber", header: "Số CCCD", required: true },
  { key: "idIssueDate", header: "Ngày cấp CCCD", required: true },
  { key: "idIssuePlace", header: "Nơi cấp CCCD", required: true },
  { key: "socialInsuranceNo", header: "Mã số BHXH", required: false },
  { key: "phone", header: "Số điện thoại", required: true },
  { key: "email", header: "Email", required: false },
  { key: "permanentAddress", header: "Địa chỉ thường trú", required: true },
  { key: "currentAddress", header: "Nơi ở hiện tại", required: true },
  { key: "emergencyName", header: "Người liên hệ khẩn cấp", required: true },
  { key: "emergencyRelation", header: "Quan hệ khẩn cấp", required: true },
  { key: "emergencyPhone", header: "SĐT khẩn cấp", required: true },
  { key: "educationLevel", header: "Trình độ học vấn", required: true },
  { key: "professionalLevel", header: "Chuyên môn", required: false },
  { key: "branchId", header: "Chi nhánh", required: true },
  { key: "jobTitle", header: "Chức danh", required: true },
  { key: "hireDate", header: "Ngày vào làm", required: true },
  { key: "certDocNo", header: "Số chứng chỉ NVBV", required: false },
  { key: "certIssuer", header: "Nơi cấp chứng chỉ NVBV", required: false },
  { key: "certIssueDate", header: "Ngày cấp chứng chỉ NVBV", required: false },
  { key: "certExpiryDate", header: "Hết hạn chứng chỉ NVBV", required: false },
];

export interface ImportRowPreview {
  rowNumber: number;
  fullName: string;
  idNumber: string;
  branchLabel: string;
  jobTitle: string;
  valid: boolean;
  errors: string[];
  payload: Record<string, unknown> | null;
}

export interface ImportPreviewResult {
  fileName: string;
  total: number;
  validCount: number;
  errorCount: number;
  rows: ImportRowPreview[];
}

export interface ImportCommitResult {
  fileName: string;
  created: number;
  skipped: number;
  codes: string[];
  errors: { rowNumber: number; fullName: string; messages: string[] }[];
}

const stripAccent = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();

function normalizeDate(raw: string): ISODate | string {
  const s = raw.trim();
  if (!s) return "";
  if (isRealDate(s)) return s;
  const dmy = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2]!.padStart(2, "0")}-${dmy[1]!.padStart(2, "0")}`;
    return isRealDate(iso) ? iso : s;
  }
  if (/^\d{5}$/.test(s)) {
    const serial = Number(s);
    if (serial >= 10000 && serial <= 65000) {
      const utc = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
      return utc.toISOString().slice(0, 10);
    }
  }
  return s;
}

function normalizeGender(raw: string): string {
  const k = stripAccent(raw);
  if (k === "nam" || k === "male" || k === "m") return "male";
  if (k === "nu" || k === "female" || k === "f") return "female";
  return raw.trim();
}

function normalizeEducation(raw: string): string {
  const k = stripAccent(raw);
  if (k === "primary" || k === "tieu hoc") return "primary";
  if (k === "lower_secondary" || k === "thcs" || k === "trung hoc co so") return "lower_secondary";
  if (k === "upper_secondary" || k === "thpt" || k === "trung hoc pho thong") return "upper_secondary";
  if (k === "vocational" || k === "trung cap" || k === "so cap" || k === "nghe") return "vocational";
  if (k === "college" || k === "cao dang") return "college";
  if (k === "university" || k === "dai hoc" || k === "cu nhan") return "university";
  return raw.trim();
}

function resolveBranchId(ctx: Ctx, raw: string): { id: ID; label: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const norm = stripAccent(trimmed);
  for (const b of ctx.db.branches) {
    if (b.id === trimmed || stripAccent(b.code) === norm || stripAccent(b.name) === norm) {
      return { id: b.id, label: b.name };
    }
  }
  return null;
}

function extractRawRows(file: { name: string; bytes: Buffer }): string[][] {
  if (file.bytes.length === 0) throw new SpreadsheetError("Tệp trống.");
  if (file.bytes.length > IMPORT_MAX_BYTES) throw new SpreadsheetError("Tệp tối đa 5 MB.");
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx")) return parseXlsxRows(file.bytes);
  if (lower.endsWith(".csv")) return parseCsvRows(file.bytes.toString("utf8"));
  throw new SpreadsheetError("Chỉ hỗ trợ tệp Excel (.xlsx) hoặc CSV (.csv).");
}

function buildColumnMap(headerRow: readonly string[]): Map<string, number> {
  const map = new Map<string, number>();
  const byNormHeader = new Map<string, string>();
  for (const col of EMPLOYEE_IMPORT_COLUMNS) {
    byNormHeader.set(stripAccent(col.header), col.key);
    byNormHeader.set(stripAccent(col.key), col.key);
  }
  let matched = 0;
  headerRow.forEach((cell, idx) => {
    const key = byNormHeader.get(stripAccent(cell));
    if (key && !map.has(key)) {
      map.set(key, idx);
      matched++;
    }
  });
  // Nếu không khớp tiêu đề, dùng thứ tự cột chuẩn của tệp mẫu
  if (matched < 5) {
    EMPLOYEE_IMPORT_COLUMNS.forEach((col, idx) => map.set(col.key, idx));
  }
  return map;
}

function analyzeRows(ctx: Ctx, file: { name: string; bytes: Buffer }): ImportPreviewResult {
  requirePerm(ctx, "employee.write");
  const allRows = extractRawRows(file);
  if (allRows.length < 2) throw new SpreadsheetError("Tệp cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.");
  const dataRows = allRows.slice(1);
  if (dataRows.length > IMPORT_MAX_ROWS) throw new SpreadsheetError(`Mỗi lần nhập tối đa ${IMPORT_MAX_ROWS} hồ sơ.`);

  const colMap = buildColumnMap(allRows[0]!);
  const seenIdNumbers = new Set<string>();
  const existingIds = new Set(ctx.db.employees.map((e) => e.idNumber));
  const previewRows: ImportRowPreview[] = [];

  dataRows.forEach((cells, i) => {
    const rowNumber = i + 2;
    const get = (key: string) => (cells[colMap.get(key) ?? -1] ?? "").trim();

    const fullName = get("fullName");
    const idNumber = get("idNumber");
    const branchRaw = get("branchId");
    const branch = resolveBranchId(ctx, branchRaw);
    const jobTitle = get("jobTitle");

    const rowErrors: string[] = [];
    if (!branch) rowErrors.push("Chi nhánh không hợp lệ (nhập HN hoặc HCM)");
    else if (!inScope(ctx.user.scope, { branchId: branch.id, siteIds: [] })) {
      rowErrors.push("Chi nhánh nằm ngoài phạm vi phụ trách");
    }
    if (idNumber && existingIds.has(idNumber)) rowErrors.push("Số CCCD đã có trong hệ thống");
    else if (idNumber && seenIdNumbers.has(idNumber)) rowErrors.push("Số CCCD bị trùng ngay trong tệp nhập");

    const payload: Record<string, unknown> = {
      fullName,
      gender: normalizeGender(get("gender")),
      dob: normalizeDate(get("dob")),
      birthPlace: get("birthPlace"),
      hometown: get("hometown"),
      ethnicity: get("ethnicity") || "Kinh",
      nationality: get("nationality") || "Việt Nam",
      idNumber,
      idIssueDate: normalizeDate(get("idIssueDate")),
      idIssuePlace: get("idIssuePlace") || "Cục CS QLHC về TTXH",
      socialInsuranceNo: get("socialInsuranceNo"),
      phone: get("phone"),
      email: get("email"),
      permanentAddress: get("permanentAddress"),
      currentAddress: get("currentAddress"),
      emergencyName: get("emergencyName"),
      emergencyRelation: get("emergencyRelation"),
      emergencyPhone: get("emergencyPhone"),
      family: [],
      educationLevel: normalizeEducation(get("educationLevel")),
      professionalLevel: get("professionalLevel"),
      certDocNo: get("certDocNo"),
      certIssuer: get("certIssuer"),
      certIssueDate: normalizeDate(get("certIssueDate")),
      certExpiryDate: normalizeDate(get("certExpiryDate")),
      branchId: branch?.id ?? "",
      jobTitle,
      hireDate: normalizeDate(get("hireDate")),
    };

    // Dùng cùng quy chuẩn validation với tạo mới từng hồ sơ (kiểm thử schema trước, không ghi DB)
    const testClone = {
      ...ctx,
      db: {
        ...ctx.db,
        employees: [],
        employeeContacts: [],
        qualifications: [],
        audit: [],
        seq: ctx.db.seq,
      },
    };
    if (branch && inScope(ctx.user.scope, { branchId: branch.id, siteIds: [] })) {
      const check = createEmployee(testClone, payload);
      if (!check.ok && check.fieldErrors) {
        for (const msg of Object.values(check.fieldErrors)) {
          if (!rowErrors.includes(msg)) rowErrors.push(msg);
        }
      }
    } else if (!fullName) {
      rowErrors.push("Nhập họ và tên");
    }

    const valid = rowErrors.length === 0;
    if (valid && idNumber) seenIdNumbers.add(idNumber);
    previewRows.push({
      rowNumber,
      fullName: fullName || "(chưa nhập)",
      idNumber: idNumber || "—",
      branchLabel: branch?.label ?? (branchRaw || "—"),
      jobTitle: jobTitle || "—",
      valid,
      errors: rowErrors,
      payload: valid ? payload : null,
    });
  });

  const validCount = previewRows.filter((r) => r.valid).length;
  return {
    fileName: file.name,
    total: previewRows.length,
    validCount,
    errorCount: previewRows.length - validCount,
    rows: previewRows,
  };
}

export function previewEmployeeImport(ctx: Ctx, file: { name: string; bytes: Buffer }): ImportPreviewResult {
  return analyzeRows(ctx, file);
}

export function commitEmployeeImport(ctx: Ctx, file: { name: string; bytes: Buffer }): ImportCommitResult {
  const preview = analyzeRows(ctx, file);
  const codes: string[] = [];
  const errors: { rowNumber: number; fullName: string; messages: string[] }[] = [];

  for (const r of preview.rows) {
    if (!r.valid || !r.payload) {
      errors.push({ rowNumber: r.rowNumber, fullName: r.fullName, messages: r.errors });
      continue;
    }
    const created = createEmployee(ctx, r.payload);
    if (!created.ok) {
      const msgs = created.fieldErrors ? Object.values(created.fieldErrors) : [created.error];
      errors.push({ rowNumber: r.rowNumber, fullName: r.fullName, messages: msgs });
      continue;
    }
    codes.push(created.data.code);
  }

  if (codes.length > 0) {
    recordAudit(ctx.db, {
      userId: ctx.user.id,
      action: "employee.import",
      entityType: "employee",
      entityId: "import",
      summary: `Nhập ${codes.length} hồ sơ từ tệp ${file.name}`,
      before: null,
      after: { fileName: file.name, created: codes.length, skipped: errors.length, codes },
    });
  }

  return {
    fileName: file.name,
    created: codes.length,
    skipped: errors.length,
    codes,
    errors,
  };
}

export function buildEmployeeImportTemplateXlsx(ctx: Ctx): { name: string; bytes: Buffer } {
  requirePerm(ctx, "employee.write");
  const branch = ctx.db.branches.find((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })) ?? ctx.db.branches[0]!;
  const isHcm = branch.code === "HCM";
  const city = isHcm ? "TP. Hồ Chí Minh" : "Hà Nội";
  const headers = EMPLOYEE_IMPORT_COLUMNS.map((c) => c.header);
  const sampleRows = [
    [
      "Trần Quốc Tuấn", "Nam", "14/05/1992", "Nam Định", "Nam Định", "Kinh", "Việt Nam",
      "999888777001", "10/06/2022", "Cục CS QLHC về TTXH", "7912345601", "0912345001", "",
      `Cầu Giấy, ${city}`, city, "Nguyễn Thị Lan", "Vợ", "0912345091",
      "THPT", "", branch.code, "Nhân viên bảo vệ", "01/12/2026",
      "NVBV-88001", "Phòng PC06", "15/08/2024", "15/08/2029",
    ],
    [
      "Phạm Minh Châu", "Nữ", "22/09/1995", city, city, "Kinh", "Việt Nam",
      "999888777002", "18/07/2023", "Cục CS QLHC về TTXH", "", "0912345002", "chau.pm@example.com",
      `Quận 3, ${city}`, city, "Phạm Văn Hùng", "Bố", "0912345092",
      "Cao đẳng", "Quản trị văn phòng", branch.code, "Nhân viên điều phối", "05/12/2026",
      "", "", "", "",
    ],
  ];
  return {
    name: "mau-nhap-ho-so-nhan-su.xlsx",
    bytes: buildValidXlsx("HoSoNhanSu", [headers, ...sampleRows]),
  };
}
