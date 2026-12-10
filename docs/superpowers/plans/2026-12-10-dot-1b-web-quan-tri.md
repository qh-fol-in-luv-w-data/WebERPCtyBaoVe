# Đợt 1b – Web quản trị (nhân sự, lý lịch, sổ lao động, mục tiêu, tuần tra, tổng quan, báo cáo ngày) – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng 10 màn web quản trị của đợt 1 (spec mục 7, màn 2–10) trên nền đợt 1a, mỗi màn có kịch bản E2E đi trọn nghiệp vụ và kiểm tra kết quả dữ liệu.

**Architecture:** Mỗi module có một file nghiệp vụ thuần trong `src/lib/data/<module>.ts` nhận `Ctx` (db, user, phạm vi xem, giờ hiện tại) – test được bằng Vitest không cần Next. Trang server lấy `Ctx` qua `getCtx()`, gọi hàm thuần, render. Ghi dữ liệu qua server action mỏng (`"use server"`) gọi hàm thuần qua `withCtx()`. Mọi thao tác ghi tạo bản ghi audit. Form dùng một bộ mô tả trường (`FieldSpec`) + schema zod dùng chung client/server.

**Tech Stack:** như đợt 1a, thêm `recharts 3.11.3` (Task 11).

**Spec:** [docs/superpowers/specs/2026-12-10-ui-design-system-design.md](../specs/2026-12-10-ui-design-system-design.md) – mục 5, 6.1–6.5, 7, 8.2. Plan trước: [1a](2026-12-10-dot-1a-nen-tang.md) (phải xong trước). Plan sau: [1c](2026-12-10-dot-1c-app-bao-ve-va-trang-kh.md).

## Global Constraints

- Toàn bộ ràng buộc chung của plan 1a vẫn áp dụng (tiếng Việt, dữ liệu giả, giờ VN, trạng thái icon + nhãn, form một cột, quyền kiểm ở lớp data, Conventional Commits + dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, không merge `main`).
- IA theo spec mục 6: thứ tự tab/section **đúng như bảng 6.2, 6.3, 6.4, 6.5**; tab dùng nhiều nhất mở mặc định; dữ liệu từ module khác **chỉ đọc + liên kết** (IA-5); tạo = trang dài theo thứ tự giấy tờ, sửa = từng section (IA-6); lịch sử mới nhất trước + chip "Hiện hành" (IA-8); tab nhạy cảm không render khi thiếu quyền (IA-9).
- Mỗi test E2E bắt đầu bằng `resetData(request)` (helper ở 1a Task 6). Số liệu kỳ vọng tính từ `createSeedData({ now: new Date(DEMO_NOW) })`, **không viết số cứng** trừ khi spec cố định (ví dụ 15 cột, 8 ô).
- Ngoài phạm vi đợt 1 (ghi rõ để không làm thừa): upload tệp thật, gửi email, điều động nhân sự, sửa quan hệ gia đình sau khi tạo, xuất PDF/DOCX phía server (chờ câu B3 – dùng in trình duyệt "Lưu thành PDF").

## Cấu trúc file thêm ở đợt 1b

```
apps/web/src/lib/data/
  types.ts  context.ts  action.ts  page-guard.ts  guards.ts  validation.ts
  employees.ts  profiles.ts  labor-book.ts  sites.ts  patrol.ts  dashboard.ts  reports.ts
apps/web/src/lib/domain/
  employee-schema.ts  form-schemas.ts  patrol-schema.ts  report-schema.ts  company.ts
apps/web/src/components/patterns/
  schema-form.tsx  form-host.tsx  editable-section.tsx  form-dialog.tsx  simple-table.tsx  url-filters.tsx  error-summary.tsx
apps/web/src/components/patrol/
  patrol-grid.tsx  kpi-row.tsx  slot-detail.tsx  slot-sheet.tsx  exception-list.tsx
apps/web/src/components/reports/
  daily-report-view.tsx  print-button.tsx
apps/web/src/app/(admin)/
  nhan-su/{page.tsx, status-meta.ts, employee-table.tsx, actions.ts, field-specs.ts}
  nhan-su/[id]/{page.tsx, employee-header.tsx, tabs.tsx, qualification-dialog.tsx}
  nhan-su/moi/{page.tsx, employee-create-form.tsx}
  nhan-su/ly-lich/{page.tsx, profile-preview.tsx, actions.ts}
  nhan-su/so-quan-ly-lao-dong/page.tsx
  muc-tieu/{page.tsx, site-table.tsx, actions.ts}  muc-tieu/[id]/{page.tsx, schedule-form.tsx}
  tuan-tra/page.tsx
  tong-quan/{page.tsx, compliance-chart.tsx}
  bao-cao-ngay/{page.tsx, report-table.tsx, actions.ts}  bao-cao-ngay/[id]/{page.tsx, report-actions.tsx}
apps/web/src/app/api/xuat/so-quan-ly-lao-dong/route.ts
apps/web/tests/unit/{helpers.ts, employee-schema.test.ts, employees-data.test.ts, profiles.test.ts, labor-book.test.ts, patrol-data.test.ts, sites-data.test.ts, dashboard-data.test.ts, reports-data.test.ts}
apps/web/tests/e2e/{seed-expect.ts, employees-list.spec.ts, employee-detail.spec.ts, employee-create.spec.ts, employee-records.spec.ts, profile-export.spec.ts, labor-book.spec.ts, patrol-monitor.spec.ts, site-config.spec.ts, dashboard-scope.spec.ts, daily-report.spec.ts}
```

---

### Task 1: Ngữ cảnh dữ liệu, schema hồ sơ và nghiệp vụ hồ sơ nhân sự (thuần)

**Files:**
- Create: `apps/web/src/lib/data/types.ts`, `context.ts`, `action.ts`, `page-guard.ts`, `guards.ts`, `validation.ts`, `employees.ts`
- Create: `apps/web/src/lib/domain/employee-schema.ts`
- Modify: `apps/web/src/lib/data/errors.ts` (thêm `NotFoundError`)
- Test: `apps/web/tests/unit/helpers.ts`, `employee-schema.test.ts`, `employees-data.test.ts`

**Interfaces:**
- Consumes (1a): `Db`, `getDb`, `getNow`, `nextId`, `resetDb` (store); `requireUser`, `getViewScope` (session); `employeesInScope`, `employeeTarget`, `siteTarget` (scope); `recordAudit`, `auditFor` (audit); `ForbiddenError`, `ActionResult` (errors); `can`, `inScope`, `Permission` (permissions); `certStatus`, `formatTenure`, `guardCompliance`, `ComplianceItem`, `CertStatus`, `EDUCATION_LABEL` (employee); `toVnDate`, `addDays` (time); kiểu trong `types.ts`.
- Produces:
  - `types.ts`: `interface Ctx { db: Db; user: AppUser; scope: Scope; now: Date }`.
  - `context.ts` (server-only): `getCtx(perm?: Permission): Promise<Ctx>`.
  - `action.ts` (server-only): `withCtx<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>>` – bắt `ForbiddenError`/`NotFoundError` thành `{ ok: false, error }`.
  - `page-guard.ts` (server-only): `guardPage<T>(fn: () => T): T` – `ForbiddenError` → `redirect("/khong-co-quyen")`, `NotFoundError` → `notFound()`.
  - `guards.ts`: `requirePerm(ctx, perm): void`; `assertEmployeeInScope(ctx, id): Employee`; `assertSiteInScope(ctx, siteId): Site` (kiểm theo **phạm vi gốc của user**, không theo phạm vi xem).
  - `validation.ts`: `fieldErrorsOf(err: ZodError): Record<string, string>` (khóa = `issue.path.join(".")`); `INVALID_MESSAGE = "Thông tin chưa hợp lệ. Kiểm tra các trường được đánh dấu."`.
  - `employee-schema.ts`: `identitySchema`, `idDocsSchema`, `contactSchema`, `emergencySchema`, `healthSchema`, `educationSchema`, `guardCertSchema`, `positionSchema`, `familyMemberSchema`, `createEmployeeSchema`, `qualificationSchema`, `conductSchema`; `SECTION_SCHEMAS` (khóa `SectionKey = "identity" | "idDocs" | "contact" | "emergency" | "health" | "education" | "position"`); `SECTION_LABEL: Record<SectionKey, string>`; `FIELD_LABEL: Record<string, string>`; `maskIdNumber(v: string): string`.
  - `employees.ts`:
    ```ts
    export interface EmployeeRow { id: ID; code: string; fullName: string; jobTitle: string; branchId: ID; branchName: string; siteId: ID | null; siteName: string | null; status: EmployeeStatus; hireDate: ISODate; tenure: string; phone: string; certStatus: CertStatus; certExpiry: ISODate | null; missing: string[] }
    export interface HistoryRow { id: ID; from: ISODate; to: ISODate | null; siteId: ID; siteName: string; projectName: string; customerName: string; role: "Bảo vệ" | "Chỉ huy"; current: boolean }
    export interface ExportRow { id: ID; exportedAt: ISODateTime; exportedByName: string; customerName: string; projectName: string | null }
    export interface EmployeeDetail {
      employee: Employee; branch: Branch; site: Site | null; project: Project | null; commanderName: string | null;
      history: HistoryRow[]; emergency: EmployeeContact | null; family: EmployeeContact[];
      guardCert: Qualification | null; otherQualifications: Qualification[]; courses: CourseResult[];
      rewards: ConductRecord[]; disciplines: ConductRecord[];
      contracts: LaborContract[] | null;          // null khi thiếu quyền employee.read_sensitive
      compliance: ComplianceItem[]; isGuard: boolean; documents: EmployeeDocument[]; exports: ExportRow[];
      account: { username: string; roleLabel: string } | null;
      tenure: string; certStatus: CertStatus; idNumberDisplay: string;
      activity: AuditEntry[]; userNames: Record<ID, string>;
      can: { write: boolean; sensitive: boolean; export: boolean };
    }
    export function isGuardEmployee(db: Db, e: Employee): boolean;
    export function listEmployeeRows(ctx: Ctx): EmployeeRow[];
    export function getEmployeeDetail(ctx: Ctx, id: ID): EmployeeDetail;
    export function createEmployee(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }>;
    export function updateEmployeeSection(ctx: Ctx, id: ID, section: SectionKey, raw: unknown): ActionResult;
    export function addQualification(ctx: Ctx, employeeId: ID, raw: unknown): ActionResult<{ id: ID }>;
    export function updateQualification(ctx: Ctx, employeeId: ID, qualificationId: ID, raw: unknown): ActionResult;
    export function addConduct(ctx: Ctx, employeeId: ID, raw: unknown): ActionResult<{ id: ID }>;
    export function removeDocument(ctx: Ctx, employeeId: ID, documentId: ID): ActionResult;
    ```

- [ ] **Step 1: Thêm `NotFoundError` và các file hạ tầng**

Thêm vào `apps/web/src/lib/data/errors.ts`:
```ts
export class NotFoundError extends Error {
  constructor(message = "Không tìm thấy dữ liệu.") { super(message); this.name = "NotFoundError"; }
}
```

`apps/web/src/lib/data/types.ts`:
```ts
import type { AppUser, Scope } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export interface Ctx { db: Db; user: AppUser; scope: Scope; now: Date }
```

`apps/web/src/lib/data/context.ts`:
```ts
import "server-only";
import type { Permission } from "@/lib/domain/permissions";
import { getDb, getNow } from "@/lib/mock/store";
import { getViewScope, requireUser } from "./session";
import type { Ctx } from "./types";

export async function getCtx(perm?: Permission): Promise<Ctx> {
  const user = await requireUser(perm);
  return { db: getDb(), user, scope: await getViewScope(user), now: getNow() };
}
```

`apps/web/src/lib/data/action.ts`:
```ts
import "server-only";
import { getCtx } from "./context";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import type { Ctx } from "./types";

export async function withCtx<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const ctx = await getCtx();
  try {
    return fn(ctx);
  } catch (e) {
    if (e instanceof ForbiddenError || e instanceof NotFoundError) return { ok: false, error: e.message };
    throw e;
  }
}
```

`apps/web/src/lib/data/page-guard.ts`:
```ts
import "server-only";
import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "./errors";

export function guardPage<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof ForbiddenError) redirect("/khong-co-quyen");
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}
```

`apps/web/src/lib/data/guards.ts`:
```ts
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
```

`apps/web/src/lib/data/validation.ts`:
```ts
import type { ZodError } from "zod";

export const INVALID_MESSAGE = "Thông tin chưa hợp lệ. Kiểm tra các trường được đánh dấu.";

export function fieldErrorsOf(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
```

- [ ] **Step 2: Viết test schema (fail)**

`apps/web/tests/unit/employee-schema.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { contactSchema, createEmployeeSchema, guardCertSchema, idDocsSchema, maskIdNumber, qualificationSchema } from "@/lib/domain/employee-schema";

const validCreate = {
  fullName: "Trần Văn Bình", gender: "male", dob: "1996-04-20", birthPlace: "Nam Định", hometown: "Nam Định", ethnicity: "Kinh", nationality: "Việt Nam",
  idNumber: "999123456789", idIssueDate: "2022-01-10", idIssuePlace: "Cục CS QLHC về TTXH", socialInsuranceNo: "",
  phone: "0912345678", email: "", permanentAddress: "Nam Định", currentAddress: "Hà Nội",
  emergencyName: "Nguyễn Thị Lan", emergencyRelation: "Vợ", emergencyPhone: "0912000111",
  family: [{ relation: "Bố", fullName: "Trần Văn Cường", birthYear: "1965", occupation: "Làm ruộng", address: "Nam Định" }],
  educationLevel: "upper_secondary", professionalLevel: "",
  certDocNo: "", certIssuer: "", certIssueDate: "", certExpiryDate: "",
  branchId: "b-hn", jobTitle: "Nhân viên bảo vệ", hireDate: "2026-12-01",
};

describe("employee-schema", () => {
  it("hồ sơ hợp lệ: chuỗi rỗng tùy chọn thành null, năm sinh thành số", () => {
    const r = createEmployeeSchema.safeParse(validCreate);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBeNull();
      expect(r.data.socialInsuranceNo).toBeNull();
      expect(r.data.family[0]!.birthYear).toBe(1965);
    }
  });
  it("CCCD phải 12 số và là số giả 999… trong bản demo", () => {
    const short = idDocsSchema.safeParse({ ...validCreate, idNumber: "1234" });
    expect(short.success).toBe(false);
    expect(short.error!.issues[0]!.message).toBe("Số CCCD gồm 12 chữ số");
    const real = idDocsSchema.safeParse({ ...validCreate, idNumber: "001234567890" });
    expect(real.error!.issues[0]!.message).toBe("Bản demo chỉ nhận CCCD giả bắt đầu bằng 999");
  });
  it("số điện thoại và email", () => {
    expect(contactSchema.safeParse({ ...validCreate, phone: "12345" }).error!.issues[0]!.message).toBe("Số điện thoại gồm 10 chữ số, bắt đầu bằng 0");
    expect(contactSchema.safeParse({ ...validCreate, email: "abc" }).error!.issues[0]!.message).toBe("Email không hợp lệ");
  });
  it("chứng chỉ NVBV: đã nhập một trường thì phải đủ số, ngày cấp, ngày hết hạn", () => {
    const r = guardCertSchema.safeParse({ certDocNo: "NVBV-1", certIssuer: "", certIssueDate: "", certExpiryDate: "" });
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["certIssuer", "certIssueDate", "certExpiryDate"]));
    expect(guardCertSchema.safeParse({ certDocNo: "", certIssuer: "", certIssueDate: "", certExpiryDate: "" }).success).toBe(true);
  });
  it("chứng chỉ: ngày hết hạn không trước ngày cấp", () => {
    const r = qualificationSchema.safeParse({ qualType: "certificate", name: "PCCC", docNo: "", issuer: "CS PCCC", issueDate: "2026-01-10", expiryDate: "2025-01-10" });
    expect(r.error!.issues[0]!.message).toBe("Ngày hết hạn phải sau ngày cấp");
  });
  it("che số CCCD", () => expect(maskIdNumber("999123456789")).toBe("999•••••••789"));
});
```

- [ ] **Step 3: Chạy, xác nhận fail.** `corepack pnpm test tests/unit/employee-schema.test.ts` → FAIL (module not found).

- [ ] **Step 4: Cài đặt `employee-schema.ts`**

`apps/web/src/lib/domain/employee-schema.ts`:
```ts
import { z } from "zod";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const required = (label: string) => z.string().trim().min(1, `Nhập ${label}`);
const requiredDate = (label: string) => z.string().regex(DATE_RE, `Chọn ${label}`);
const optionalText = z.string().trim().transform((v) => v || null);
const optionalDate = z.string().refine((v) => v === "" || DATE_RE.test(v), "Ngày không hợp lệ").transform((v) => v || null);
const optionalInt = (label: string, min: number, max: number) =>
  z.string().trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), `${label} từ ${min} đến ${max}`)
    .transform((v) => (v ? Number(v) : null));

export const identitySchema = z.object({
  fullName: required("họ và tên").max(100, "Họ và tên tối đa 100 ký tự"),
  gender: z.enum(["male", "female"], { error: "Chọn giới tính" }),
  dob: requiredDate("ngày sinh"),
  birthPlace: required("nơi sinh"),
  hometown: required("quê quán"),
  ethnicity: required("dân tộc"),
  nationality: required("quốc tịch"),
});

export const idDocsSchema = z.object({
  idNumber: z.string().trim().regex(/^\d{12}$/, "Số CCCD gồm 12 chữ số").refine((v) => v.startsWith("999"), "Bản demo chỉ nhận CCCD giả bắt đầu bằng 999"),
  idIssueDate: requiredDate("ngày cấp"),
  idIssuePlace: required("nơi cấp"),
  socialInsuranceNo: z.string().trim().refine((v) => v === "" || /^\d{10}$/.test(v), "Mã số BHXH gồm 10 chữ số").transform((v) => v || null),
});

export const contactSchema = z.object({
  phone: z.string().trim().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
  email: z.string().trim().refine((v) => v === "" || z.email().safeParse(v).success, "Email không hợp lệ").transform((v) => v || null),
  permanentAddress: required("địa chỉ thường trú"),
  currentAddress: required("nơi ở hiện tại"),
});

export const emergencySchema = z.object({
  emergencyName: required("họ tên người liên hệ khẩn cấp"),
  emergencyRelation: required("quan hệ"),
  emergencyPhone: z.string().trim().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"),
});

export const healthSchema = z.object({
  heightCm: optionalInt("Chiều cao (cm)", 120, 220),
  weightKg: optionalInt("Cân nặng (kg)", 35, 150),
  bloodType: z.enum(["", "O", "A", "B", "AB"]).transform((v) => v || null),
  healthCheckDate: optionalDate,
});

export const educationSchema = z.object({
  educationLevel: z.enum(["primary", "lower_secondary", "upper_secondary", "vocational", "college", "university"], { error: "Chọn trình độ học vấn" }),
  professionalLevel: optionalText,
});

const guardCertBase = z.object({ certDocNo: optionalText, certIssuer: optionalText, certIssueDate: optionalDate, certExpiryDate: optionalDate });
type GuardCertOut = z.output<typeof guardCertBase>;
function refineGuardCert(v: GuardCertOut, ctx: z.RefinementCtx) {
  const any = v.certDocNo || v.certIssuer || v.certIssueDate || v.certExpiryDate;
  if (!any) return;
  if (!v.certDocNo) ctx.addIssue({ code: "custom", path: ["certDocNo"], message: "Nhập số chứng chỉ" });
  if (!v.certIssuer) ctx.addIssue({ code: "custom", path: ["certIssuer"], message: "Nhập cơ quan cấp" });
  if (!v.certIssueDate) ctx.addIssue({ code: "custom", path: ["certIssueDate"], message: "Chọn ngày cấp" });
  if (!v.certExpiryDate) ctx.addIssue({ code: "custom", path: ["certExpiryDate"], message: "Chọn ngày hết hạn" });
  if (v.certIssueDate && v.certExpiryDate && v.certExpiryDate <= v.certIssueDate) ctx.addIssue({ code: "custom", path: ["certExpiryDate"], message: "Ngày hết hạn phải sau ngày cấp" });
}
export const guardCertSchema = guardCertBase.superRefine(refineGuardCert);

export const positionSchema = z.object({
  branchId: required("chi nhánh"),
  jobTitle: required("chức danh"),
  hireDate: requiredDate("ngày vào làm"),
});

export const familyMemberSchema = z.object({
  relation: required("quan hệ"),
  fullName: required("họ tên"),
  birthYear: optionalInt("Năm sinh", 1900, 2026),
  occupation: optionalText,
  address: optionalText,
});

export const createEmployeeSchema = z
  .object({
    ...identitySchema.shape, ...idDocsSchema.shape, ...contactSchema.shape, ...emergencySchema.shape,
    family: z.array(familyMemberSchema).max(10, "Tối đa 10 người"),
    ...educationSchema.shape, ...guardCertBase.shape, ...positionSchema.shape,
  })
  .superRefine((v, ctx) => refineGuardCert(v, ctx));

export const qualificationSchema = z
  .object({
    qualType: z.enum(["security_guard_cert", "degree", "certificate"], { error: "Chọn loại" }),
    name: required("tên bằng cấp/chứng chỉ"),
    docNo: optionalText,
    issuer: required("nơi cấp"),
    issueDate: requiredDate("ngày cấp"),
    expiryDate: optionalDate,
  })
  .superRefine((v, ctx) => {
    if (v.expiryDate && v.expiryDate <= v.issueDate) ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Ngày hết hạn phải sau ngày cấp" });
    if (v.qualType === "security_guard_cert") {
      if (!v.docNo) ctx.addIssue({ code: "custom", path: ["docNo"], message: "Nhập số chứng chỉ" });
      if (!v.expiryDate) ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Chọn ngày hết hạn" });
    }
  });

export const conductSchema = z.object({
  kind: z.enum(["reward", "discipline"]),
  eventDate: requiredDate("ngày"),
  title: required("hình thức"),
  description: required("nội dung"),
  decisionNo: optionalText,
  siteId: optionalText,
});

export const SECTION_SCHEMAS = {
  identity: identitySchema, idDocs: idDocsSchema, contact: contactSchema, emergency: emergencySchema,
  health: healthSchema, education: educationSchema, position: positionSchema,
} as const;
export type SectionKey = keyof typeof SECTION_SCHEMAS;

export const SECTION_LABEL: Record<SectionKey, string> = {
  identity: "Nhận dạng", idDocs: "Giấy tờ tùy thân", contact: "Liên hệ và địa chỉ", emergency: "Liên hệ khẩn cấp",
  health: "Sức khỏe", education: "Trình độ", position: "Vị trí hiện tại",
};

export const FIELD_LABEL: Record<string, string> = {
  fullName: "Họ và tên", gender: "Giới tính", dob: "Ngày sinh", birthPlace: "Nơi sinh", hometown: "Quê quán", ethnicity: "Dân tộc", nationality: "Quốc tịch",
  idNumber: "Số CCCD", idIssueDate: "Ngày cấp", idIssuePlace: "Nơi cấp", socialInsuranceNo: "Mã số BHXH",
  phone: "Số điện thoại", email: "Email", permanentAddress: "Địa chỉ thường trú", currentAddress: "Nơi ở hiện tại",
  emergencyName: "Người liên hệ khẩn cấp", emergencyRelation: "Quan hệ", emergencyPhone: "Số điện thoại khẩn cấp",
  heightCm: "Chiều cao (cm)", weightKg: "Cân nặng (kg)", bloodType: "Nhóm máu", healthCheckDate: "Ngày khám sức khỏe gần nhất",
  educationLevel: "Học vấn phổ thông", professionalLevel: "Trình độ chuyên môn",
  branchId: "Chi nhánh", jobTitle: "Chức danh", hireDate: "Ngày vào làm",
};

export function maskIdNumber(v: string): string {
  return v.length < 7 ? v : `${v.slice(0, 3)}${"•".repeat(v.length - 6)}${v.slice(-3)}`;
}
```

- [ ] **Step 5: Chạy test schema → PASS.**

- [ ] **Step 6: Viết test nghiệp vụ hồ sơ (fail)**

`apps/web/tests/unit/helpers.ts`:
```ts
import type { Ctx } from "@/lib/data/types";
import { getDb, getNow } from "@/lib/mock/store";

export function ctxFor(userId: string): Ctx {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error(`Không có user ${userId}`);
  return { db, user, scope: user.scope, now: getNow() };
}
```

`apps/web/tests/unit/employees-data.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { addConduct, createEmployee, getEmployeeDetail, listEmployeeRows, removeDocument, updateEmployeeSection, updateQualification } from "@/lib/data/employees";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const newEmployee = {
  fullName: "Trần Văn Bình", gender: "male", dob: "1996-04-20", birthPlace: "Nam Định", hometown: "Nam Định", ethnicity: "Kinh", nationality: "Việt Nam",
  idNumber: "999123456789", idIssueDate: "2022-01-10", idIssuePlace: "Cục CS QLHC về TTXH", socialInsuranceNo: "",
  phone: "0912345678", email: "", permanentAddress: "Nam Định", currentAddress: "Hà Nội",
  emergencyName: "Nguyễn Thị Lan", emergencyRelation: "Vợ", emergencyPhone: "0912000111", family: [],
  educationLevel: "upper_secondary", professionalLevel: "",
  certDocNo: "NVBV-99999", certIssuer: "Phòng PC06", certIssueDate: "2025-06-01", certExpiryDate: "2030-06-01",
  branchId: IDS.branches.hn, jobTitle: "Nhân viên bảo vệ", hireDate: "2026-12-01",
};
const byCode = (code: string) => getDb().employees.find((e) => e.code === code)!;

describe("hồ sơ nhân sự – đọc", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chỉ huy s-01 chỉ thấy 7 người của s-01", () => {
    const rows = listEmployeeRows(ctxFor(IDS.users.commanderS1));
    expect(rows).toHaveLength(7);
    expect(new Set(rows.map((r) => r.siteId))).toEqual(new Set([IDS.sites.s1]));
  });
  it("NV0002 có chứng chỉ sắp hết hạn, NV0004 thiếu giấy khám trong danh sách", () => {
    const rows = listEmployeeRows(ctxFor(IDS.users.hr));
    expect(rows.find((r) => r.code === "NV0002")!.certStatus).toBe("expiring");
    expect(rows.find((r) => r.code === "NV0004")!.missing).toContain("Giấy khám sức khỏe");
  });
  it("chỉ huy s-01 mở hồ sơ người ở s-04 bị từ chối", () => {
    const atS4 = getDb().assignments.find((a) => a.siteId === IDS.sites.s4 && a.endDate === null)!.employeeId;
    expect(() => getEmployeeDetail(ctxFor(IDS.users.commanderS1), atS4)).toThrow(ForbiddenError);
  });
  it("hợp đồng chỉ có với quyền dữ liệu nhạy cảm; CCCD bị che với chỉ huy", () => {
    const id = byCode("NV0002").id;
    const asHr = getEmployeeDetail(ctxFor(IDS.users.hr), id);
    const asCmd = getEmployeeDetail(ctxFor(IDS.users.commanderS1), id);
    expect(asHr.contracts).not.toBeNull();
    expect(asCmd.contracts).toBeNull();
    expect(asHr.idNumberDisplay).toBe(asHr.employee.idNumber);
    expect(asCmd.idNumberDisplay).toMatch(/^999•+\d{3}$/);
  });
  it("quá trình công tác mới nhất trước, dòng hiện hành đánh dấu", () => {
    const d = getEmployeeDetail(ctxFor(IDS.users.hr), byCode("NV0002").id);
    expect(d.history[0]!.current).toBe(true);
    const froms = d.history.map((h) => h.from);
    expect([...froms].sort().reverse()).toEqual(froms);
  });
});

describe("hồ sơ nhân sự – ghi", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("tạo hồ sơ: mã kế tiếp, liên hệ khẩn cấp, chứng chỉ, audit", () => {
    const ctx = ctxFor(IDS.users.hr);
    const res = createEmployee(ctx, newEmployee);
    expect(res).toMatchObject({ ok: true, data: { code: "NV0041" } });
    if (!res.ok) return;
    const d = getEmployeeDetail(ctx, res.data.id);
    expect(d.emergency?.fullName).toBe("Nguyễn Thị Lan");
    expect(d.guardCert?.docNo).toBe("NVBV-99999");
    expect(d.activity[0]!.summary).toBe("Tạo hồ sơ");
    expect(listEmployeeRows(ctx).some((r) => r.code === "NV0041")).toBe(true);
  });
  it("tạo hồ sơ thiếu CCCD trả lỗi đúng trường", () => {
    const res = createEmployee(ctxFor(IDS.users.hr), { ...newEmployee, idNumber: "" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.idNumber).toBe("Số CCCD gồm 12 chữ số");
  });
  it("trùng CCCD bị chặn", () => {
    const res = createEmployee(ctxFor(IDS.users.hr), { ...newEmployee, idNumber: byCode("NV0001").idNumber });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.idNumber).toMatch(/đã có trong hồ sơ NV0001/);
  });
  it("chỉ huy không tạo được; quản lý HN không tạo được hồ sơ chi nhánh HCM", () => {
    expect(() => createEmployee(ctxFor(IDS.users.commanderS1), newEmployee)).toThrow(ForbiddenError);
    expect(() => createEmployee(ctxFor(IDS.users.managerHn), { ...newEmployee, branchId: IDS.branches.hcm })).toThrow(ForbiddenError);
  });
  it("sửa section chỉ ghi trường đổi, audit có trước/sau", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0006");
    const oldAddress = e.currentAddress;
    const res = updateEmployeeSection(ctx, e.id, "contact", { phone: e.phone, email: e.email ?? "", permanentAddress: e.permanentAddress, currentAddress: "12 Trần Duy Hưng, Hà Nội" });
    expect(res.ok).toBe(true);
    const entry = getDb().audit.at(-1)!;
    expect(entry.before).toEqual({ currentAddress: oldAddress });
    expect(entry.after).toEqual({ currentAddress: "12 Trần Duy Hưng, Hà Nội" });
    expect(entry.summary).toMatch(/^Sửa Liên hệ và địa chỉ: Nơi ở hiện tại ".*" → "12 Trần Duy Hưng, Hà Nội"$/);
  });
  it("sửa không đổi gì thì không ghi audit", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0006");
    const before = getDb().audit.length;
    updateEmployeeSection(ctx, e.id, "contact", { phone: e.phone, email: e.email ?? "", permanentAddress: e.permanentAddress, currentAddress: e.currentAddress });
    expect(getDb().audit.length).toBe(before);
  });
  it("số điện thoại sai trả lỗi trường", () => {
    const e = byCode("NV0006");
    const res = updateEmployeeSection(ctxFor(IDS.users.hr), e.id, "contact", { phone: "123", email: "", permanentAddress: "x", currentAddress: "y" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.phone).toBeDefined();
  });
  it("đổi hạn chứng chỉ NVBV còn 20 ngày → sắp hết hạn; xóa giấy khám → thiếu điều kiện", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0010");
    const q = getDb().qualifications.find((x) => x.employeeId === e.id && x.qualType === "security_guard_cert")!;
    expect(updateQualification(ctx, e.id, q.id, { qualType: q.qualType, name: q.name, docNo: q.docNo ?? "", issuer: q.issuer, issueDate: q.issueDate, expiryDate: "2026-12-30" }).ok).toBe(true);
    const doc = getDb().documents.find((d) => d.employeeId === e.id && d.docType === "health_check")!;
    expect(removeDocument(ctx, e.id, doc.id).ok).toBe(true);
    const d = getEmployeeDetail(ctx, e.id);
    expect(d.certStatus).toBe("expiring");
    expect(d.compliance.find((c) => c.key === "health_check")!.ok).toBe(false);
    expect(listEmployeeRows(ctx).find((r) => r.id === e.id)!.certStatus).toBe("expiring");
  });
  it("thêm khen thưởng hiện trong hồ sơ, audit ghi lại", () => {
    const ctx = ctxFor(IDS.users.hr);
    const e = byCode("NV0010");
    const res = addConduct(ctx, e.id, { kind: "reward", eventDate: "2026-12-05", title: "Nhân viên tiêu biểu tháng", description: "Hỗ trợ KH xử lý sự cố", decisionNo: "15/2026/QĐ-KT", siteId: "" });
    expect(res.ok).toBe(true);
    const d = getEmployeeDetail(ctx, e.id);
    expect(d.rewards[0]!.title).toBe("Nhân viên tiêu biểu tháng");
    expect(d.activity[0]!.summary).toBe("Thêm khen thưởng: Nhân viên tiêu biểu tháng");
  });
});
```

- [ ] **Step 7: Chạy, xác nhận fail.**

- [ ] **Step 8: Cài đặt `employees.ts`**

`apps/web/src/lib/data/employees.ts`:
```ts
import { certStatus, formatTenure, guardCompliance, type CertStatus } from "@/lib/domain/employee";
import {
  FIELD_LABEL, SECTION_LABEL, SECTION_SCHEMAS, conductSchema, createEmployeeSchema, maskIdNumber, qualificationSchema, type SectionKey,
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
import { assertEmployeeInScope, requirePerm } from "./guards";
import { employeesInScope } from "./scope";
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
  can: { write: boolean; sensitive: boolean; export: boolean };
}

const pad4 = (n: number) => String(n).padStart(4, "0");
const show = (k: string, v: unknown) => (v === null || v === undefined || v === "" ? "(trống)" : `"${k === "idNumber" ? maskIdNumber(String(v)) : String(v)}"`);

export function isGuardEmployee(db: Db, e: Employee): boolean {
  return db.assignments.some((a) => a.employeeId === e.id) || /bảo vệ|chỉ huy/i.test(e.jobTitle);
}

function latestGuardCert(db: Db, employeeId: ID): Qualification | null {
  return db.qualifications
    .filter((q) => q.employeeId === employeeId && q.qualType === "security_guard_cert")
    .sort((a, b) => (b.expiryDate ?? "").localeCompare(a.expiryDate ?? ""))[0] ?? null;
}

function complianceOf(db: Db, e: Employee, today: ISODate) {
  return guardCompliance({
    employee: e, today,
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
  const account = e.userId ? db.users.find((u) => u.id === e.userId) : undefined;
  const names = userNames(db);
  return {
    employee: e, branch: db.branches.find((b) => b.id === e.branchId)!, site, project,
    commanderName: commanderAssignment ? db.employees.find((x) => x.id === commanderAssignment.employeeId)?.fullName ?? null : null,
    history,
    emergency: db.employeeContacts.find((c) => c.employeeId === id && c.kind === "emergency") ?? null,
    family: db.employeeContacts.filter((c) => c.employeeId === id && c.kind === "family"),
    guardCert, otherQualifications: quals.filter((q) => q.id !== guardCert?.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    courses: db.courseResults.filter((c) => c.employeeId === id),
    rewards: conduct.filter((c) => c.kind === "reward"), disciplines: conduct.filter((c) => c.kind === "discipline"),
    contracts: sensitive ? db.laborContracts.filter((c) => c.employeeId === id).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)) : null,
    compliance: complianceOf(db, e, today), isGuard: isGuardEmployee(db, e),
    documents: db.documents.filter((d) => d.employeeId === id),
    exports: db.exports.filter((x) => x.employeeIds.includes(id)).sort((a, b) => b.exportedAt.localeCompare(a.exportedAt)).map((x) => ({
      id: x.id, exportedAt: x.exportedAt, exportedByName: names[x.exportedBy] ?? x.exportedBy,
      customerName: db.customers.find((c) => c.id === x.customerId)?.name ?? "", projectName: x.projectId ? db.projects.find((p) => p.id === x.projectId)?.name ?? null : null,
    })),
    account: account ? { username: account.username, roleLabel: ROLE_LABEL[account.role] } : null,
    tenure: formatTenure(e.hireDate, e.terminationDate ?? today), certStatus: certStatus(guardCert?.expiryDate, today),
    idNumberDisplay: sensitive ? e.idNumber : maskIdNumber(e.idNumber),
    activity: auditFor(db, "employee", id), userNames: names,
    can: { write: can(ctx.user, "employee.write"), sensitive, export: can(ctx.user, "profile.export") },
  };
}

function duplicateIdError(db: Db, idNumber: string, exceptId?: ID): string | null {
  const other = db.employees.find((x) => x.idNumber === idNumber && x.id !== exceptId);
  return other ? `Số CCCD này đã có trong hồ sơ ${other.code}` : null;
}

export function createEmployee(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "employee.write");
  const parsed = createEmployeeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (!db.branches.some((b) => b.id === v.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh" } };
  if (!inScope(ctx.user.scope, { branchId: v.branchId, siteIds: [] })) throw new ForbiddenError("Bạn chỉ tạo được hồ sơ trong chi nhánh mình phụ trách.");
  const dup = duplicateIdError(db, v.idNumber);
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

export function updateEmployeeSection(ctx: Ctx, id: ID, section: SectionKey, raw: unknown): ActionResult {
  requirePerm(ctx, "employee.write");
  const e = assertEmployeeInScope(ctx, id);
  const { db } = ctx;
  const parsed = SECTION_SCHEMAS[section].safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const values = parsed.data as Record<string, unknown>;

  if (section === "idDocs") {
    const dup = duplicateIdError(db, String(values.idNumber), id);
    if (dup) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { idNumber: dup } };
  }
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
  const mask = (o: Record<string, unknown>) => ("idNumber" in o ? { ...o, idNumber: maskIdNumber(String(o.idNumber)) } : o);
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
  recordAudit(ctx.db, { userId: ctx.user.id, action: "document.delete", entityType: "employee", entityId: employeeId, summary: `Xóa giấy tờ: ${DOC_LABEL[doc!.docType]}`, before: doc, after: null });
  return { ok: true, data: undefined };
}
```

- [ ] **Step 9: Chạy `corepack pnpm test` → toàn bộ PASS; `corepack pnpm typecheck` sạch.**

- [ ] **Step 10: Commit**

```bash
git add apps/web/src/lib apps/web/tests/unit
git commit -m "feat(data): schema hồ sơ nhân sự, ngữ cảnh dữ liệu và nghiệp vụ đọc/ghi hồ sơ có audit

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Màn danh sách hồ sơ nhân sự

**Files:**
- Create: `apps/web/src/app/(admin)/nhan-su/page.tsx`, `status-meta.ts`, `employee-table.tsx`
- Create: `apps/web/tests/e2e/seed-expect.ts`, `apps/web/tests/e2e/employees-list.spec.ts`

**Interfaces:**
- Consumes: `getCtx` (Task 1), `listEmployeeRows`, `EmployeeRow` (Task 1), `DataTable`, `FacetConfig` (1a Task 10), `StatusChip`, `PageHeader`, `EmptyState`, `EMPLOYEE_STATUS_LABEL`, `formatDate`.
- Produces: `CERT_STATUS_META: Record<CertStatus, { label: string; tone: Tone; icon: LucideIcon }>` và `EMPLOYEE_STATUS_TONE: Record<EmployeeStatus, { tone: Tone; icon: LucideIcon }>` (export từ `nhan-su/status-meta.ts`, dùng lại ở Task 3 và 11); route `/nhan-su` với tham số URL `q`, `f.branchId`, `f.status`, `f.certStatus`, `f.siteId`, `xem`.
- `seed-expect.ts`: `seedNow(): Db` = `createSeedData({ now: new Date(DEMO_NOW) })`.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/seed-expect.ts`:
```ts
import { DEMO_NOW } from "@/lib/mock/fixtures";
import { createSeedData } from "@/lib/mock/seed";

export const seedNow = () => createSeedData({ now: new Date(DEMO_NOW) });
```

`apps/web/tests/e2e/employees-list.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("lọc chi nhánh + Đang làm, tìm tên, ẩn cột, lưu chế độ xem", async ({ page }) => {
  const db = seedNow();
  const hnActive = db.employees.filter((e) => e.branchId === IDS.branches.hn && e.status === "active");
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su");
  await expect(page.getByText(`${db.employees.length} kết quả`)).toBeVisible();

  await page.getByRole("group", { name: "Bộ lọc" }).getByRole("button", { name: /Chi nhánh/ }).click();
  await page.getByRole("option", { name: /Chi nhánh Hà Nội/ }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Bộ lọc" }).getByRole("button", { name: /Trạng thái/ }).click();
  await page.getByRole("option", { name: /Đang làm/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText(`${hnActive.length} kết quả`)).toBeVisible();

  await page.reload();
  await expect(page.getByText(`${hnActive.length} kết quả`)).toBeVisible();

  const target = hnActive[3]!;
  await page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại").fill(target.code);
  await expect(page.getByText("1 kết quả")).toBeVisible();
  await expect(page.getByRole("link", { name: target.fullName })).toBeVisible();
  await page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại").fill("");

  await page.getByRole("button", { name: "Cột hiển thị" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Số điện thoại" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("columnheader", { name: "Số điện thoại" })).toHaveCount(0);

  await page.getByRole("button", { name: "Chế độ xem" }).click();
  await page.getByRole("menuitem", { name: "Lưu chế độ xem hiện tại" }).click();
  await page.getByLabel("Tên chế độ xem").fill("HN đang làm");
  await page.getByRole("button", { name: "Lưu" }).click();

  await page.goto("/nhan-su");
  await expect(page.getByText(`${db.employees.length} kết quả`)).toBeVisible();
  await page.getByRole("button", { name: "Chế độ xem" }).click();
  await page.getByRole("menuitem", { name: "HN đang làm" }).click();
  await expect(page.getByText(`${hnActive.length} kết quả`)).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Số điện thoại" })).toHaveCount(0);
});

test("lọc chứng chỉ sắp hết hạn có NV0002", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su?f.certStatus=expiring");
  await expect(page.getByRole("cell", { name: "NV0002" })).toBeVisible();
});

test("chỉ huy chỉ thấy người của mục tiêu mình; mở hồ sơ người mục tiêu khác bị chặn", async ({ page }) => {
  const db = seedNow();
  const atS1 = db.assignments.filter((a) => a.siteId === IDS.sites.s1 && a.endDate === null);
  const atS4 = db.assignments.find((a) => a.siteId === IDS.sites.s4 && a.endDate === null)!;
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/nhan-su");
  await expect(page.getByText(`${atS1.length} kết quả`)).toBeVisible();
  await page.goto(`/nhan-su/${atS4.employeeId}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("bấm dòng mở xem nhanh, có liên kết mở hồ sơ", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su");
  await page.getByRole("cell", { name: "NV0002" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("link", { name: "Mở hồ sơ" })).toBeVisible();
  await expect(page).toHaveURL(/xem=/);
});
```

- [ ] **Step 2: Chạy, xác nhận fail.** `corepack pnpm e2e --project=desktop tests/e2e/employees-list.spec.ts` → FAIL (404).

- [ ] **Step 3: Cài đặt bảng client**

`apps/web/src/app/(admin)/nhan-su/status-meta.ts` (không có `"use client"` để cả server component lẫn client component dùng được; hằng số export từ module client không đọc được phía server):
```ts
import { CircleCheck, CircleDashed, CircleX, Clock, UserCheck, UserMinus, UserX } from "lucide-react";
import type { Tone } from "@/components/patterns/status-config";
import type { CertStatus } from "@/lib/domain/employee";
import type { EmployeeStatus } from "@/lib/domain/types";

export const CERT_STATUS_META: Record<CertStatus, { label: string; tone: Tone; icon: typeof CircleCheck }> = {
  valid: { label: "Còn hạn", tone: "on-time", icon: CircleCheck },
  expiring: { label: "Sắp hết hạn", tone: "late", icon: Clock },
  expired: { label: "Đã hết hạn", tone: "missed", icon: CircleX },
  none: { label: "Chưa có", tone: "upcoming", icon: CircleDashed },
};
export const EMPLOYEE_STATUS_TONE: Record<EmployeeStatus, { tone: Tone; icon: typeof UserCheck }> = {
  active: { tone: "on-time", icon: UserCheck }, on_leave: { tone: "late", icon: UserMinus }, terminated: { tone: "upcoming", icon: UserX },
};
```

`apps/web/src/app/(admin)/nhan-su/employee-table.tsx`:
```tsx
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { FileOutput, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type FacetConfig } from "@/components/patterns/data-table";
import { DefinitionList } from "@/components/patterns/section-card";
import { EmptyState } from "@/components/patterns/empty-state";
import { StatusChip } from "@/components/patterns/status-chip";
import type { EmployeeRow } from "@/lib/data/employees";
import type { CertStatus } from "@/lib/domain/employee";
import { EMPLOYEE_STATUS_LABEL } from "@/lib/domain/employee";
import { formatDate } from "@/lib/domain/format";
import { CERT_STATUS_META, EMPLOYEE_STATUS_TONE } from "./status-meta";


const columns: ColumnDef<EmployeeRow, unknown>[] = [
  { accessorKey: "code", header: "Mã NV", meta: { label: "Mã NV" }, cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
  {
    accessorKey: "fullName", header: "Họ tên", meta: { label: "Họ tên" }, enableHiding: false,
    cell: ({ row }) => <Link href={`/nhan-su/${row.original.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">{row.original.fullName}</Link>,
  },
  { accessorKey: "jobTitle", header: "Chức danh", meta: { label: "Chức danh" } },
  { accessorKey: "branchId", header: "Chi nhánh", meta: { label: "Chi nhánh" }, cell: ({ row }) => row.original.branchName },
  { accessorKey: "siteId", header: "Mục tiêu", meta: { label: "Mục tiêu" }, cell: ({ row }) => row.original.siteName ?? <span className="text-muted-foreground">Chưa điều động</span> },
  {
    accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" },
    cell: ({ row }) => { const t = EMPLOYEE_STATUS_TONE[row.original.status]; return <StatusChip size="sm" tone={t.tone} icon={t.icon} label={EMPLOYEE_STATUS_LABEL[row.original.status]} />; },
  },
  {
    accessorKey: "certStatus", header: "Chứng chỉ NVBV", meta: { label: "Chứng chỉ NVBV" },
    cell: ({ row }) => { const m = CERT_STATUS_META[row.original.certStatus]; return <StatusChip size="sm" tone={m.tone} icon={m.icon} label={m.label} />; },
  },
  { accessorKey: "tenure", header: "Thâm niên", meta: { label: "Thâm niên" }, enableSorting: false },
  { accessorKey: "phone", header: "Số điện thoại", meta: { label: "Số điện thoại" }, cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
];

export function EmployeeTable({ rows, canExport, canWrite }: { rows: EmployeeRow[]; canExport: boolean; canWrite: boolean }) {
  const router = useRouter();
  const uniq = <T,>(arr: T[]) => [...new Map(arr.map((x) => [JSON.stringify(x), x])).values()];
  const facets: FacetConfig[] = [
    { columnId: "branchId", title: "Chi nhánh", options: uniq(rows.map((r) => ({ value: r.branchId, label: r.branchName }))) },
    { columnId: "siteId", title: "Mục tiêu", options: uniq(rows.filter((r) => r.siteId).map((r) => ({ value: r.siteId!, label: r.siteName! }))) },
    { columnId: "status", title: "Trạng thái", options: (Object.keys(EMPLOYEE_STATUS_LABEL) as EmployeeStatus[]).map((s) => ({ value: s, label: EMPLOYEE_STATUS_LABEL[s] })) },
    { columnId: "certStatus", title: "Chứng chỉ NVBV", options: (Object.keys(CERT_STATUS_META) as CertStatus[]).map((s) => ({ value: s, label: CERT_STATUS_META[s].label })) },
  ];
  return (
    <DataTable<EmployeeRow>
      tableId="nhan-su" data={rows} columns={columns} getRowId={(r) => r.id}
      getSearchText={(r) => `${r.fullName} ${r.code} ${r.phone}`} searchPlaceholder="Tìm theo tên, mã NV, số điện thoại" facets={facets}
      bulkActions={canExport ? (sel) => (
        <Button size="sm" className="h-7" onClick={() => router.push(`/nhan-su/ly-lich?ids=${sel.map((r) => r.id).join(",")}`)}>
          <FileOutput aria-hidden className="size-4" />Xuất lý lịch ({sel.length})
        </Button>
      ) : undefined}
      previewTitle={(r) => r.fullName}
      renderPreview={(r) => (
        <div className="space-y-4">
          <DefinitionList items={[
            { label: "Mã NV", value: r.code, mono: true }, { label: "Chức danh", value: r.jobTitle }, { label: "Chi nhánh", value: r.branchName },
            { label: "Mục tiêu đang trực", value: r.siteName }, { label: "Ngày vào làm", value: formatDate(r.hireDate) }, { label: "Thâm niên", value: r.tenure },
            { label: "Chứng chỉ NVBV", value: `${CERT_STATUS_META[r.certStatus].label}${r.certExpiry ? ` – hết hạn ${formatDate(r.certExpiry)}` : ""}` },
            { label: "Thiếu điều kiện", value: r.missing.length ? r.missing.join(", ") : "Không" },
          ]} />
          <Button asChild className="w-full"><Link href={`/nhan-su/${r.id}`}>Mở hồ sơ</Link></Button>
        </div>
      )}
      emptyState={<EmptyState icon={Users} title="Chưa có hồ sơ nào" description="Phạm vi đang chọn chưa có nhân viên." action={canWrite ? <Button asChild><Link href="/nhan-su/moi">Tạo hồ sơ</Link></Button> : undefined} />}
    />
  );
}
```

- [ ] **Step 4: Cài đặt trang**

`apps/web/src/app/(admin)/nhan-su/page.tsx`:
```tsx
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listEmployeeRows } from "@/lib/data/employees";
import { can } from "@/lib/domain/permissions";
import { EmployeeTable } from "./employee-table";

export const metadata = { title: "Hồ sơ nhân sự" };

export default async function EmployeesPage() {
  const ctx = await getCtx("employee.read");
  const rows = listEmployeeRows(ctx);
  const canWrite = can(ctx.user, "employee.write");
  return (
    <>
      <PageHeader title="Hồ sơ nhân sự" description="Danh sách nhân viên trong phạm vi đang chọn."
        actions={canWrite ? <Button asChild><Link href="/nhan-su/moi"><Plus aria-hidden className="size-4" />Tạo hồ sơ</Link></Button> : undefined} />
      <EmployeeTable rows={rows} canExport={can(ctx.user, "profile.export")} canWrite={canWrite} />
    </>
  );
}
```

- [ ] **Step 5: Chạy E2E → PASS** (test "chỉ huy…" cần trang chi tiết – tạm thời Task 2 pass 3/4; test đó pass sau Task 3. Chạy `-g "lọc|xem nhanh"`).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/app/\(admin\)/nhan-su apps/web/tests/e2e
git commit -m "feat(nhan-su): danh sách hồ sơ có lọc, tìm không dấu, chế độ xem, xem nhanh, chọn để xuất lý lịch

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Pattern form dùng chung và trang chi tiết hồ sơ (6 tab, sửa từng section)

**Files:**
- Create: `apps/web/src/components/patterns/form-host.tsx`, `schema-form.tsx`, `editable-section.tsx`, `form-dialog.tsx`, `simple-table.tsx`, `error-summary.tsx`
- Create: `apps/web/src/lib/domain/form-schemas.ts` (sổ đăng ký schema cho form phía client – Task 10, 12 bổ sung khóa)
- Create: `apps/web/src/app/(admin)/nhan-su/field-specs.ts`, `actions.ts`
- Create: `apps/web/src/app/(admin)/nhan-su/[id]/page.tsx`, `employee-header.tsx`, `tabs.tsx`
- Test: `apps/web/tests/component/schema-form.test.tsx`, `apps/web/tests/e2e/employee-detail.spec.ts`

**Interfaces:**
- Consumes: Task 1 (`getEmployeeDetail`, `EmployeeDetail`, `SECTION_SCHEMAS`, `createEmployeeSchema`, `qualificationSchema`, `conductSchema`, `SectionKey`, `updateEmployeeSection`), Task 2 (`CERT_STATUS_META`, `EMPLOYEE_STATUS_TONE`), 1a (`RecordLayout`, `RecordHeader`, `SectionCard`, `DefinitionList`, `Field`, `FieldRow`, `ConfirmDialog`, `useUnsavedWarning`, `StatusChip`).
- Produces:
  - `form-schemas.ts`: `FORM_SCHEMAS = { ...SECTION_SCHEMAS, create, qualification, conduct }`, `type FormSchemaKey = keyof typeof FORM_SCHEMAS`. Schema không truyền được từ server sang client nên form client tra schema theo khóa chuỗi.
  - `FieldSpec`: `{ name: string; label: string; type: "text" | "date" | "select" | "tel" | "email" | "number" | "textarea"; required?: boolean; hint?: string; options?: { value: string; label: string }[]; row?: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email" }`.
  - `useFormHost(): { close: () => void }` + `FormHostContext` (form-host.tsx).
  - `SchemaForm({ schemaKey: FormSchemaKey; fields: FieldSpec[]; defaults: Record<string, unknown>; action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; submitLabel: string; successMessage: string })`.
  - `EditableSection({ id, title, description?, canEdit, editLabel?, view, form })`; `FormDialog({ title, description?, trigger: React.ReactNode, children })`.
  - `SimpleTable({ caption, columns: string[], rows: { key: string; cells: React.ReactNode[] }[], empty: string })`.
  - `ErrorSummary({ errors: Record<string, string>; labels: Record<string, string> })` – hộp lỗi ở đầu form, liên kết tới từng trường.
  - Field spec export từ `field-specs.ts`: `IDENTITY_FIELDS`, `ID_DOC_FIELDS`, `CONTACT_FIELDS`, `EMERGENCY_FIELDS`, `HEALTH_FIELDS`, `EDUCATION_FIELDS`, `GUARD_CERT_FIELDS`, `positionFields(branches: { value: string; label: string }[])`, `QUALIFICATION_FIELDS`, `conductFields(kind: "reward" | "discipline", sites: { value: string; label: string }[])`, `GENDER_LABEL`.
  - Server action (`nhan-su/actions.ts`): `createEmployeeAction(values)`, `saveSectionAction(employeeId, section, values)`, `addQualificationAction(employeeId, values)`, `updateQualificationAction(employeeId, qualificationId, values)`, `addConductAction(employeeId, values)`, `removeDocumentAction(employeeId, documentId)` – tất cả trả `ActionResult`.
  - Tab value (URL `?tab=`): `cong-tac` (mặc định), `ca-nhan`, `dao-tao`, `khen-thuong-ky-luat`, `hop-dong-luong`, `ho-so-tuan-thu`. Section id neo: `vi-tri`, `qua-trinh`, `nhan-dang`, `giay-to`, `lien-he`, `khan-cap`, `gia-dinh`, `suc-khoe`, `chung-chi-nvbv`, `trinh-do`, `bang-cap`, `khoa-dao-tao`, `khen-thuong`, `ky-luat`, `hdld`, `don-gia`, `bao-hiem`, `tuan-thu`, `giay-to-dinh-kem`, `lich-su-xuat`, `tai-khoan`.

- [ ] **Step 1: Viết component test SchemaForm (fail)**

`apps/web/tests/component/schema-form.test.tsx`:
```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SchemaForm } from "@/components/patterns/schema-form";
import { CONTACT_FIELDS } from "@/app/(admin)/nhan-su/field-specs";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const defaults = { phone: "0912345678", email: "", permanentAddress: "Nam Định", currentAddress: "Hà Nội" };

describe("SchemaForm", () => {
  it("chặn gửi khi sai, hiện lỗi tại trường và nối aria", async () => {
    const action = vi.fn();
    render(<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={defaults} action={action} submitLabel="Lưu liên hệ" successMessage="Đã lưu" />);
    const phone = screen.getByLabelText(/Số điện thoại/);
    await userEvent.clear(phone);
    await userEvent.type(phone, "123");
    await userEvent.click(screen.getByRole("button", { name: "Lưu liên hệ" }));
    expect(action).not.toHaveBeenCalled();
    expect(await screen.findByText("Số điện thoại gồm 10 chữ số, bắt đầu bằng 0")).toBeInTheDocument();
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveAttribute("aria-describedby", expect.stringContaining("phone-loi"));
  });
  it("gửi giá trị thô lên action khi hợp lệ và hiện lỗi server trả về", async () => {
    const action = vi.fn().mockResolvedValue({ ok: false, error: "x", fieldErrors: { currentAddress: "Địa chỉ bị từ chối" } });
    render(<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={defaults} action={action} submitLabel="Lưu liên hệ" successMessage="Đã lưu" />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu liên hệ" }));
    expect(action).toHaveBeenCalledWith(defaults);
    expect(await screen.findByText("Địa chỉ bị từ chối")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt pattern form**

`apps/web/src/lib/domain/form-schemas.ts`:
```ts
import { conductSchema, createEmployeeSchema, qualificationSchema, SECTION_SCHEMAS } from "./employee-schema";

export const FORM_SCHEMAS = {
  ...SECTION_SCHEMAS,
  create: createEmployeeSchema,
  qualification: qualificationSchema,
  conduct: conductSchema,
} as const;
export type FormSchemaKey = keyof typeof FORM_SCHEMAS;
```

`apps/web/src/components/patterns/form-host.tsx`:
```tsx
"use client";
import { createContext, useContext } from "react";

export const FormHostContext = createContext<{ close: () => void }>({ close: () => {} });
export const useFormHost = () => useContext(FormHostContext);
```

`apps/web/src/components/patterns/schema-form.tsx`:
```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/data/errors";
import { FORM_SCHEMAS, type FormSchemaKey } from "@/lib/domain/form-schemas";
import { Field, FieldRow } from "./field";
import { useFormHost } from "./form-host";
import { useUnsavedWarning } from "./use-unsaved-warning";

export interface FieldSpec {
  name: string; label: string; type: "text" | "date" | "select" | "tel" | "email" | "number" | "textarea";
  required?: boolean; hint?: string; options?: { value: string; label: string }[]; row?: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email";
}

export const selectClass = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-[invalid=true]:border-destructive";

function errorAt(errors: FieldValues, name: string): string | undefined {
  const v = name.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], errors) as { message?: string } | undefined;
  return v?.message;
}

export function FieldInput({ spec, form, id }: { spec: FieldSpec; form: UseFormReturn<FieldValues>; id?: string }) {
  const inputId = id ?? spec.name;
  const error = errorAt(form.formState.errors, spec.name);
  const describedBy = [spec.hint ? `${inputId}-goi-y` : null, error ? `${inputId}-loi` : null].filter(Boolean).join(" ") || undefined;
  const common = { id: inputId, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, "aria-required": spec.required || undefined, ...form.register(spec.name) };
  let control: React.ReactNode;
  if (spec.type === "select") {
    control = (
      <select {...common} className={selectClass}>
        <option value="">Chọn…</option>
        {spec.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  } else if (spec.type === "textarea") {
    control = <Textarea {...common} rows={3} />;
  } else {
    control = <Input {...common} type={spec.type === "number" ? "text" : spec.type} inputMode={spec.type === "number" ? "numeric" : spec.inputMode} autoComplete={spec.autoComplete ?? "off"} />;
  }
  return <Field label={spec.label} htmlFor={inputId} required={spec.required} hint={spec.hint} error={error}>{control}</Field>;
}

export function RenderFields({ fields, form, idPrefix = "" }: { fields: FieldSpec[]; form: UseFormReturn<FieldValues>; idPrefix?: string }) {
  const groups: FieldSpec[][] = [];
  for (const f of fields) {
    const last = groups.at(-1);
    if (f.row && last && last[0]!.row === f.row) last.push(f);
    else groups.push([f]);
  }
  return (
    <>
      {groups.map((g) => g.length === 1
        ? <FieldInput key={g[0]!.name} spec={g[0]!} form={form} id={`${idPrefix}${g[0]!.name}`} />
        : <FieldRow key={g.map((x) => x.name).join("|")}>{g.map((f) => <FieldInput key={f.name} spec={f} form={form} id={`${idPrefix}${f.name}`} />)}</FieldRow>)}
    </>
  );
}

export function SchemaForm({ schemaKey, fields, defaults, action, submitLabel, successMessage }: {
  schemaKey: FormSchemaKey; fields: FieldSpec[]; defaults: Record<string, unknown>;
  action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; submitLabel: string; successMessage: string;
}) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({ resolver: zodResolver(FORM_SCHEMAS[schemaKey] as never), defaultValues: defaults });
  useUnsavedWarning(form.formState.isDirty && !pending);
  const onSubmit = form.handleSubmit(() =>
    start(async () => {
      const res = await action(form.getValues());
      if (!res.ok) {
        if (res.fieldErrors) for (const [k, m] of Object.entries(res.fieldErrors)) form.setError(k, { message: m });
        else toast.error(res.error);
        return;
      }
      toast.success(successMessage);
      form.reset(form.getValues());
      close();
      router.refresh();
    }),
  );
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-4">
      <RenderFields fields={fields} form={form} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => { form.reset(defaults); close(); }}>Hủy</Button>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  );
}
```
Ghi chú: `zodResolver(... as never)` vì `FORM_SCHEMAS[schemaKey]` là union nhiều schema – kiểu được kiểm lại ở server bằng chính schema đó.

`apps/web/src/components/patterns/editable-section.tsx`:
```tsx
"use client";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormHostContext } from "./form-host";
import { SectionCard } from "./section-card";

export function EditableSection({ id, title, description, canEdit, editLabel, view, form }: {
  id: string; title: string; description?: string; canEdit: boolean; editLabel?: string; view: React.ReactNode; form?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <SectionCard id={id} title={title} description={description}
      action={canEdit && form && !editing ? (
        <Button variant="ghost" size="sm" className="h-7" onClick={() => setEditing(true)} aria-label={editLabel ?? `Sửa ${title.toLowerCase()}`}>
          <Pencil aria-hidden className="size-3.5" />Sửa
        </Button>
      ) : undefined}>
      {editing ? <FormHostContext.Provider value={{ close: () => setEditing(false) }}>{form}</FormHostContext.Provider> : view}
    </SectionCard>
  );
}
```

`apps/web/src/components/patterns/form-dialog.tsx`:
```tsx
"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormHostContext } from "./form-host";

export function FormDialog({ title, description, trigger, children }: { title: string; description?: string; trigger: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
        <FormHostContext.Provider value={{ close: () => setOpen(false) }}>{children}</FormHostContext.Provider>
      </DialogContent>
    </Dialog>
  );
}
```

`apps/web/src/components/patterns/simple-table.tsx`:
```tsx
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function SimpleTable({ caption, columns, rows, empty }: { caption: string; columns: string[]; rows: { key: string; cells: React.ReactNode[] }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader><TableRow>{columns.map((c) => <TableHead key={c} className="whitespace-nowrap">{c}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((r) => <TableRow key={r.key}>{r.cells.map((c, i) => <TableCell key={i} className="align-top">{c}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </div>
  );
}
```

`apps/web/src/components/patterns/error-summary.tsx`:
```tsx
"use client";
import { useEffect, useRef } from "react";

export function ErrorSummary({ errors, labels }: { errors: Record<string, string>; labels: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const keys = Object.keys(errors);
  useEffect(() => { if (keys.length) ref.current?.focus(); }, [keys.length]);
  if (!keys.length) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby="tom-tat-loi" className="rounded-xl border-2 border-destructive bg-card p-4 focus:outline-none">
      <h2 id="tom-tat-loi" className="font-semibold text-destructive">Có {keys.length} trường cần sửa</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {keys.map((k) => <li key={k}><a className="underline" href={`#${k}`}>{labels[k] ?? k}: {errors[k]}</a></li>)}
      </ul>
    </div>
  );
}
```

- [ ] **Step 4: Cài đặt field spec và server action**

`apps/web/src/app/(admin)/nhan-su/field-specs.ts`:
```ts
import type { FieldSpec } from "@/components/patterns/schema-form";
import { EDUCATION_LABEL } from "@/lib/domain/employee";

export const GENDER_LABEL = { male: "Nam", female: "Nữ" } as const;

export const IDENTITY_FIELDS: FieldSpec[] = [
  { name: "fullName", label: "Họ và tên", type: "text", required: true, autoComplete: "name" },
  { name: "gender", label: "Giới tính", type: "select", required: true, row: "gt", options: [{ value: "male", label: "Nam" }, { value: "female", label: "Nữ" }] },
  { name: "dob", label: "Ngày sinh", type: "date", required: true, row: "gt" },
  { name: "birthPlace", label: "Nơi sinh", type: "text", required: true, row: "ns" },
  { name: "hometown", label: "Quê quán", type: "text", required: true, row: "ns" },
  { name: "ethnicity", label: "Dân tộc", type: "text", required: true, row: "dt" },
  { name: "nationality", label: "Quốc tịch", type: "text", required: true, row: "dt" },
];
export const ID_DOC_FIELDS: FieldSpec[] = [
  { name: "idNumber", label: "Số CCCD", type: "text", required: true, inputMode: "numeric", row: "cccd", hint: "12 chữ số. Bản demo chỉ nhận số giả bắt đầu bằng 999." },
  { name: "idIssueDate", label: "Ngày cấp", type: "date", required: true, row: "cccd" },
  { name: "idIssuePlace", label: "Nơi cấp", type: "text", required: true, row: "cccd" },
  { name: "socialInsuranceNo", label: "Mã số BHXH", type: "text", inputMode: "numeric", hint: "10 chữ số, để trống nếu chưa có." },
];
export const CONTACT_FIELDS: FieldSpec[] = [
  { name: "phone", label: "Số điện thoại", type: "tel", required: true, row: "lh", autoComplete: "tel" },
  { name: "email", label: "Email", type: "email", row: "lh", autoComplete: "email" },
  { name: "permanentAddress", label: "Địa chỉ thường trú", type: "text", required: true },
  { name: "currentAddress", label: "Nơi ở hiện tại", type: "text", required: true },
];
export const EMERGENCY_FIELDS: FieldSpec[] = [
  { name: "emergencyName", label: "Họ tên", type: "text", required: true, row: "kc" },
  { name: "emergencyRelation", label: "Quan hệ", type: "text", required: true, row: "kc" },
  { name: "emergencyPhone", label: "Số điện thoại", type: "tel", required: true },
];
export const HEALTH_FIELDS: FieldSpec[] = [
  { name: "heightCm", label: "Chiều cao (cm)", type: "number", row: "sk" },
  { name: "weightKg", label: "Cân nặng (kg)", type: "number", row: "sk" },
  { name: "bloodType", label: "Nhóm máu", type: "select", row: "sk", options: ["O", "A", "B", "AB"].map((v) => ({ value: v, label: v })) },
  { name: "healthCheckDate", label: "Ngày khám sức khỏe gần nhất", type: "date" },
];
export const EDUCATION_FIELDS: FieldSpec[] = [
  { name: "educationLevel", label: "Học vấn phổ thông", type: "select", required: true, hint: "Nhân viên bảo vệ cần tốt nghiệp THCS trở lên.", options: Object.entries(EDUCATION_LABEL).map(([value, label]) => ({ value, label })) },
  { name: "professionalLevel", label: "Trình độ chuyên môn", type: "text" },
];
export const GUARD_CERT_FIELDS: FieldSpec[] = [
  { name: "certDocNo", label: "Số chứng chỉ", type: "text", row: "c1" },
  { name: "certIssuer", label: "Cơ quan cấp", type: "text", row: "c1" },
  { name: "certIssueDate", label: "Ngày cấp", type: "date", row: "c2" },
  { name: "certExpiryDate", label: "Ngày hết hạn", type: "date", row: "c2", hint: "Chứng chỉ có giá trị 5 năm kể từ ngày cấp." },
];
export const positionFields = (branches: { value: string; label: string }[]): FieldSpec[] => [
  { name: "branchId", label: "Chi nhánh", type: "select", required: true, options: branches },
  { name: "jobTitle", label: "Chức danh", type: "text", required: true, row: "vl" },
  { name: "hireDate", label: "Ngày vào làm", type: "date", required: true, row: "vl" },
];
export const QUALIFICATION_FIELDS: FieldSpec[] = [
  { name: "qualType", label: "Loại", type: "select", required: true, options: [{ value: "security_guard_cert", label: "Chứng chỉ nghiệp vụ bảo vệ" }, { value: "degree", label: "Bằng cấp" }, { value: "certificate", label: "Chứng chỉ khác" }] },
  { name: "name", label: "Tên bằng cấp/chứng chỉ", type: "text", required: true },
  { name: "docNo", label: "Số hiệu", type: "text", row: "q1" },
  { name: "issuer", label: "Nơi cấp", type: "text", required: true, row: "q1" },
  { name: "issueDate", label: "Ngày cấp", type: "date", required: true, row: "q2" },
  { name: "expiryDate", label: "Ngày hết hạn", type: "date", row: "q2", hint: "Để trống nếu không có thời hạn." },
];
export const conductFields = (kind: "reward" | "discipline", sites: { value: string; label: string }[]): FieldSpec[] => [
  { name: "eventDate", label: "Ngày", type: "date", required: true, row: "cd" },
  { name: "decisionNo", label: "Số quyết định", type: "text", row: "cd" },
  { name: "title", label: "Hình thức", type: "text", required: true, hint: kind === "reward" ? "Ví dụ: Giấy khen, Thưởng nóng" : "Ví dụ: Khiển trách, Cảnh cáo" },
  { name: "description", label: kind === "reward" ? "Nội dung khen thưởng" : "Hành vi vi phạm", type: "textarea", required: true },
  { name: "siteId", label: "Mục tiêu", type: "select", options: sites },
];
```

`apps/web/src/app/(admin)/nhan-su/actions.ts`:
```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { addConduct, addQualification, createEmployee, removeDocument, updateEmployeeSection, updateQualification } from "@/lib/data/employees";
import type { SectionKey } from "@/lib/domain/employee-schema";

const refresh = (id?: string) => { revalidatePath("/nhan-su"); if (id) revalidatePath(`/nhan-su/${id}`); };

export async function createEmployeeAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => createEmployee(ctx, values));
  if (res.ok) refresh(res.data.id);
  return res;
}
export async function saveSectionAction(employeeId: string, section: SectionKey, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => updateEmployeeSection(ctx, employeeId, section, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function addQualificationAction(employeeId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addQualification(ctx, employeeId, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function updateQualificationAction(employeeId: string, qualificationId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => updateQualification(ctx, employeeId, qualificationId, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function addConductAction(employeeId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addConduct(ctx, employeeId, values));
  if (res.ok) refresh(employeeId);
  return res;
}
export async function removeDocumentAction(employeeId: string, documentId: string) {
  const res = await withCtx((ctx) => removeDocument(ctx, employeeId, documentId));
  if (res.ok) refresh(employeeId);
  return res;
}
```

- [ ] **Step 5: Chạy component test → PASS.**

- [ ] **Step 6: Viết E2E chi tiết (fail)**

`apps/web/tests/e2e/employee-detail.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));
const idOf = (code: string) => seedNow().employees.find((e) => e.code === code)!.id;

test("tab mặc định là Công tác, đúng thứ tự 6 tab với nhân sự", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0002")}`);
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveText(["Công tác", "Cá nhân", "Đào tạo & chứng chỉ", "Khen thưởng & kỷ luật", "Hợp đồng & lương", "Hồ sơ & tuân thủ", "Hoạt động"]);
  await expect(page.getByRole("tab", { name: "Công tác" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Quá trình công tác" })).toBeVisible();
  await expect(page.getByText(/sắp hết hạn/i).first()).toBeVisible();
});

test("chỉ huy không có tab Hợp đồng & lương trong DOM; gõ URL tab đó bị chặn", async ({ page }) => {
  const id = idOf("NV0002");
  await loginAs(page, IDS.users.commanderS1);
  await page.goto(`/nhan-su/${id}`);
  await expect(page.getByRole("tab", { name: "Công tác" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Hợp đồng & lương" })).toHaveCount(0);
  expect(await page.content()).not.toContain("Hợp đồng lao động");
  await page.goto(`/nhan-su/${id}?tab=hop-dong-luong`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("khóa đào tạo nội bộ chỉ đọc, có liên kết về module Đào tạo", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0002")}?tab=dao-tao`);
  const section = page.locator("#khoa-dao-tao");
  await expect(section.getByRole("heading", { name: "Khóa đào tạo nội bộ" })).toBeVisible();
  await expect(section.getByRole("button", { name: /Sửa/ })).toHaveCount(0);
  await expect(section.locator("input, select, textarea")).toHaveCount(0);
  await expect(section.getByRole("link", { name: "Xem ở module Đào tạo" })).toHaveAttribute("href", "/dao-tao");
});

test("sửa nơi ở: rời trang chưa lưu thì cảnh báo; lưu thì cập nhật và ghi audit trước/sau", async ({ page }) => {
  const id = idOf("NV0006");
  const before = seedNow().employees.find((e) => e.id === id)!.currentAddress;
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${id}?tab=ca-nhan`);
  const section = page.locator("#lien-he");
  await section.getByRole("button", { name: /Sửa/ }).click();
  await section.getByLabel(/Nơi ở hiện tại/).fill("12 Trần Duy Hưng, Hà Nội");

  let warned = "";
  page.once("dialog", async (d) => { warned = d.message(); await d.dismiss(); });
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Hồ sơ nhân sự" }).click();
  expect(warned).toContain("thay đổi chưa lưu");
  await expect(page).toHaveURL(new RegExp(`/nhan-su/${id}`));

  await section.getByRole("button", { name: "Lưu liên hệ và địa chỉ" }).click();
  await expect(section.getByText("12 Trần Duy Hưng, Hà Nội")).toBeVisible();
  await page.reload();
  await expect(page.locator("#lien-he").getByText("12 Trần Duy Hưng, Hà Nội")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText(`Sửa Liên hệ và địa chỉ: Nơi ở hiện tại "${before}" → "12 Trần Duy Hưng, Hà Nội"`)).toBeVisible();
});
```

- [ ] **Step 7: Cài đặt header và tab**

`apps/web/src/app/(admin)/nhan-su/[id]/employee-header.tsx`:
```tsx
import Link from "next/link";
import { FileOutput, ShieldAlert, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecordHeader } from "@/components/patterns/record-layout";
import { StatusChip } from "@/components/patterns/status-chip";
import type { EmployeeDetail } from "@/lib/data/employees";
import { EMPLOYEE_STATUS_LABEL } from "@/lib/domain/employee";
import { formatDate } from "@/lib/domain/format";
import { CERT_STATUS_META, EMPLOYEE_STATUS_TONE } from "../status-meta";

export function EmployeeHeader({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  const initials = e.fullName.split(" ").slice(-2).map((w) => w[0]).join("");
  const missing = d.isGuard && e.status !== "terminated" ? d.compliance.filter((c) => !c.ok) : [];
  const st = EMPLOYEE_STATUS_TONE[e.status];
  const cert = CERT_STATUS_META[d.certStatus];
  return (
    <RecordHeader
      title={e.fullName}
      subtitle={<>{e.jobTitle} · <span className="font-mono">{e.code}</span></>}
      avatar={<span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-lg font-semibold text-accent-foreground">{initials}</span>}
      chips={<>
        <StatusChip tone={st.tone} icon={st.icon} label={EMPLOYEE_STATUS_LABEL[e.status]} />
        {d.isGuard && (d.certStatus === "expiring" || d.certStatus === "expired" || d.certStatus === "none") && (
          <StatusChip tone={cert.tone} icon={ShieldAlert} label={d.certStatus === "none" ? "Chưa có chứng chỉ NVBV" : `Chứng chỉ NVBV ${cert.label.toLowerCase()}`} />
        )}
        {missing.length > 0 && (
          <Link href="?tab=ho-so-tuan-thu#tuan-thu"><StatusChip tone="missed" icon={TriangleAlert} label={`Thiếu ${missing.length} điều kiện`} /></Link>
        )}
      </>}
      meta={[
        { label: "Chi nhánh", value: d.branch.name },
        { label: "Mục tiêu đang trực", value: d.site?.name ?? "Chưa điều động" },
        { label: "Ngày vào làm", value: formatDate(e.hireDate) },
        { label: "Thâm niên", value: d.tenure },
        { label: "Số điện thoại", value: <span className="font-mono">{e.phone}</span> },
        { label: "Chỉ huy trực tiếp", value: d.commanderName ?? "—" },
      ]}
      actions={d.can.export ? <Button asChild variant="outline"><Link href={`/nhan-su/ly-lich?ids=${e.id}`}><FileOutput aria-hidden className="size-4" />Xuất lý lịch</Link></Button> : undefined}
    />
  );
}
```

`apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx` – server component, mỗi tab một hàm, **thứ tự section đúng bảng 6.2**:
```tsx
import Link from "next/link";
import { CircleCheck, CircleX, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditableSection } from "@/components/patterns/editable-section";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { DOC_LABEL, type EmployeeDetail } from "@/lib/data/employees";
import { EDUCATION_LABEL } from "@/lib/domain/employee";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { CERT_STATUS_META } from "../status-meta";
import { addConductAction, addQualificationAction, saveSectionAction, updateQualificationAction } from "../actions";
import {
  CONTACT_FIELDS, EDUCATION_FIELDS, EMERGENCY_FIELDS, GENDER_LABEL, HEALTH_FIELDS, IDENTITY_FIELDS, ID_DOC_FIELDS, QUALIFICATION_FIELDS, conductFields, positionFields,
} from "../field-specs";
import { DeleteDocumentButton } from "./qualification-dialog";

const current = <StatusChip size="sm" tone="on-time" icon={CircleCheck} label="Hiện hành" />;
const s = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));

export function WorkTab({ d, branches }: { d: EmployeeDetail; branches: { value: string; label: string }[] }) {
  const e = d.employee;
  return (
    <>
      <EditableSection id="vi-tri" title="Vị trí hiện tại" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Chi nhánh", value: d.branch.name }, { label: "Chức danh", value: e.jobTitle },
          { label: "Mục tiêu đang trực", value: d.site ? <Link className="underline" href={`/muc-tieu/${d.site.id}`}>{d.site.name}</Link> : null },
          { label: "Dự án", value: d.project?.name }, { label: "Chỉ huy trực tiếp", value: d.commanderName },
          { label: "Ngày vào làm", value: formatDate(e.hireDate) }, { label: "Thâm niên", value: d.tenure },
        ]} />}
        form={<SchemaForm schemaKey="position" fields={positionFields(branches)} defaults={{ branchId: e.branchId, jobTitle: e.jobTitle, hireDate: e.hireDate }}
          action={saveSectionAction.bind(null, e.id, "position")} submitLabel="Lưu vị trí hiện tại" successMessage="Đã lưu vị trí hiện tại" />} />
      <SectionCard id="qua-trinh" title="Quá trình công tác" description="Lấy từ lịch sử điều động. Điều động tại Dự án & mục tiêu.">
        <SimpleTable caption="Quá trình công tác" columns={["Từ", "Đến", "Mục tiêu", "Dự án / KH", "Vai trò", ""]} empty="Chưa có lịch sử điều động."
          rows={d.history.map((h) => ({ key: h.id, cells: [
            formatDate(h.from), h.to ? formatDate(h.to) : "Nay", <Link key="l" className="underline" href={`/muc-tieu/${h.siteId}`}>{h.siteName}</Link>,
            <span key="p">{h.projectName}<span className="block text-xs text-muted-foreground">{h.customerName}</span></span>, h.role, h.current ? current : null,
          ] }))} />
      </SectionCard>
      <SectionCard id="lich-ca" title="Lịch ca & chấm công gần đây" description="Đề xuất – có khi triển khai module Ca & công (đợt 3).">
        <p className="text-sm text-muted-foreground">Chưa có dữ liệu ca trực.</p>
      </SectionCard>
    </>
  );
}

export function PersonalTab({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  const save = (section: Parameters<typeof saveSectionAction>[1]) => saveSectionAction.bind(null, e.id, section);
  return (
    <>
      <EditableSection id="nhan-dang" title="Nhận dạng" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Họ và tên", value: e.fullName }, { label: "Giới tính", value: GENDER_LABEL[e.gender] }, { label: "Ngày sinh", value: formatDate(e.dob) },
          { label: "Nơi sinh", value: e.birthPlace }, { label: "Quê quán", value: e.hometown }, { label: "Dân tộc", value: e.ethnicity }, { label: "Quốc tịch", value: e.nationality },
        ]} />}
        form={<SchemaForm schemaKey="identity" fields={IDENTITY_FIELDS} defaults={{ fullName: e.fullName, gender: e.gender, dob: e.dob, birthPlace: e.birthPlace, hometown: e.hometown, ethnicity: e.ethnicity, nationality: e.nationality }}
          action={save("identity")} submitLabel="Lưu nhận dạng" successMessage="Đã lưu nhận dạng" />} />
      <EditableSection id="giay-to" title="Giấy tờ tùy thân" canEdit={d.can.write && d.can.sensitive}
        view={<DefinitionList items={[
          { label: "Số CCCD", value: d.idNumberDisplay, mono: true }, { label: "Ngày cấp", value: formatDate(e.idIssueDate) }, { label: "Nơi cấp", value: e.idIssuePlace },
          { label: "Mã số BHXH", value: e.socialInsuranceNo, mono: true },
        ]} />}
        form={<SchemaForm schemaKey="idDocs" fields={ID_DOC_FIELDS} defaults={{ idNumber: e.idNumber, idIssueDate: e.idIssueDate, idIssuePlace: e.idIssuePlace, socialInsuranceNo: s(e.socialInsuranceNo) }}
          action={save("idDocs")} submitLabel="Lưu giấy tờ tùy thân" successMessage="Đã lưu giấy tờ tùy thân" />} />
      <EditableSection id="lien-he" title="Liên hệ và địa chỉ" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Số điện thoại", value: e.phone, mono: true }, { label: "Email", value: e.email },
          { label: "Địa chỉ thường trú", value: e.permanentAddress }, { label: "Nơi ở hiện tại", value: e.currentAddress },
        ]} />}
        form={<SchemaForm schemaKey="contact" fields={CONTACT_FIELDS} defaults={{ phone: e.phone, email: s(e.email), permanentAddress: e.permanentAddress, currentAddress: e.currentAddress }}
          action={save("contact")} submitLabel="Lưu liên hệ và địa chỉ" successMessage="Đã lưu liên hệ và địa chỉ" />} />
      <EditableSection id="khan-cap" title="Liên hệ khẩn cấp" canEdit={d.can.write}
        view={<DefinitionList items={[{ label: "Họ tên", value: d.emergency?.fullName }, { label: "Quan hệ", value: d.emergency?.relation }, { label: "Số điện thoại", value: d.emergency?.phone, mono: true }]} />}
        form={<SchemaForm schemaKey="emergency" fields={EMERGENCY_FIELDS} defaults={{ emergencyName: s(d.emergency?.fullName), emergencyRelation: s(d.emergency?.relation), emergencyPhone: s(d.emergency?.phone) }}
          action={save("emergency")} submitLabel="Lưu liên hệ khẩn cấp" successMessage="Đã lưu liên hệ khẩn cấp" />} />
      <SectionCard id="gia-dinh" title="Quan hệ gia đình">
        <SimpleTable caption="Quan hệ gia đình" columns={["Quan hệ", "Họ tên", "Năm sinh", "Nghề nghiệp", "Nơi ở"]} empty="Chưa khai quan hệ gia đình."
          rows={d.family.map((f) => ({ key: f.id, cells: [f.relation, f.fullName, f.birthYear ?? "", f.occupation ?? "", f.address ?? ""] }))} />
      </SectionCard>
      <EditableSection id="suc-khoe" title="Sức khỏe" canEdit={d.can.write}
        view={<DefinitionList items={[
          { label: "Chiều cao", value: e.heightCm ? `${e.heightCm} cm` : null }, { label: "Cân nặng", value: e.weightKg ? `${e.weightKg} kg` : null },
          { label: "Nhóm máu", value: e.bloodType }, { label: "Ngày khám sức khỏe gần nhất", value: e.healthCheckDate ? formatDate(e.healthCheckDate) : null },
        ]} />}
        form={<SchemaForm schemaKey="health" fields={HEALTH_FIELDS} defaults={{ heightCm: s(e.heightCm), weightKg: s(e.weightKg), bloodType: s(e.bloodType), healthCheckDate: s(e.healthCheckDate) }}
          action={save("health")} submitLabel="Lưu sức khỏe" successMessage="Đã lưu sức khỏe" />} />
    </>
  );
}

function qualDefaults(q: EmployeeDetail["otherQualifications"][number]) {
  return { qualType: q.qualType, name: q.name, docNo: s(q.docNo), issuer: q.issuer, issueDate: q.issueDate, expiryDate: s(q.expiryDate) };
}

export function TrainingTab({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  const c = d.guardCert;
  const meta = CERT_STATUS_META[d.certStatus];
  const addQual = (label: string, qualType: string) => (
    <FormDialog title={label} trigger={<Button variant="ghost" size="sm" className="h-7"><Plus aria-hidden className="size-3.5" />{label}</Button>}>
      <SchemaForm schemaKey="qualification" fields={QUALIFICATION_FIELDS} defaults={{ qualType, name: qualType === "security_guard_cert" ? "Chứng chỉ nghiệp vụ bảo vệ" : "", docNo: "", issuer: "", issueDate: "", expiryDate: "" }}
        action={addQualificationAction.bind(null, e.id)} submitLabel="Lưu" successMessage="Đã thêm" />
    </FormDialog>
  );
  return (
    <>
      <SectionCard id="chung-chi-nvbv" title="Chứng chỉ nghiệp vụ bảo vệ"
        action={d.can.write ? (c ? (
          <FormDialog title="Sửa chứng chỉ nghiệp vụ bảo vệ" trigger={<Button variant="ghost" size="sm" className="h-7">Sửa</Button>}>
            <SchemaForm schemaKey="qualification" fields={QUALIFICATION_FIELDS} defaults={qualDefaults(c)} action={updateQualificationAction.bind(null, e.id, c.id)} submitLabel="Lưu chứng chỉ" successMessage="Đã lưu chứng chỉ" />
          </FormDialog>
        ) : addQual("Thêm chứng chỉ NVBV", "security_guard_cert")) : undefined}>
        {c ? (
          <DefinitionList items={[
            { label: "Số chứng chỉ", value: c.docNo, mono: true }, { label: "Cơ quan cấp", value: c.issuer }, { label: "Ngày cấp", value: formatDate(c.issueDate) },
            { label: "Ngày hết hạn", value: c.expiryDate ? formatDate(c.expiryDate) : null },
            { label: "Trạng thái", value: <StatusChip size="sm" tone={meta.tone} icon={meta.icon} label={meta.label} /> },
          ]} />
        ) : <p className="text-sm text-muted-foreground">Chưa có chứng chỉ nghiệp vụ bảo vệ.</p>}
      </SectionCard>
      <EditableSection id="trinh-do" title="Trình độ" canEdit={d.can.write}
        view={<DefinitionList items={[{ label: "Học vấn phổ thông", value: EDUCATION_LABEL[e.educationLevel] }, { label: "Trình độ chuyên môn", value: e.professionalLevel }]} />}
        form={<SchemaForm schemaKey="education" fields={EDUCATION_FIELDS} defaults={{ educationLevel: e.educationLevel, professionalLevel: s(e.professionalLevel) }}
          action={saveSectionAction.bind(null, e.id, "education")} submitLabel="Lưu trình độ" successMessage="Đã lưu trình độ" />} />
      <SectionCard id="bang-cap" title="Bằng cấp, chứng chỉ khác" action={d.can.write ? addQual("Thêm bằng cấp", "certificate") : undefined}>
        <SimpleTable caption="Bằng cấp, chứng chỉ khác" columns={["Loại", "Tên", "Nơi cấp", "Ngày cấp", "Hết hạn"]} empty="Chưa có bằng cấp, chứng chỉ khác."
          rows={d.otherQualifications.map((q) => ({ key: q.id, cells: [q.qualType === "degree" ? "Bằng cấp" : q.qualType === "certificate" ? "Chứng chỉ" : "Chứng chỉ NVBV", q.name, q.issuer, formatDate(q.issueDate), q.expiryDate ? formatDate(q.expiryDate) : "Không thời hạn"] }))} />
      </SectionCard>
      <SectionCard id="khoa-dao-tao" title="Khóa đào tạo nội bộ" description="Kết quả lấy từ module Đào tạo, sửa tại đó."
        action={<Link href="/dao-tao" className="text-sm text-primary underline">Xem ở module Đào tạo</Link>}>
        <SimpleTable caption="Khóa đào tạo nội bộ" columns={["Khóa", "Ngày hoàn thành", "Điểm cao nhất", "Kết quả"]} empty="Chưa tham gia khóa nào."
          rows={d.courses.map((c) => ({ key: c.id, cells: [c.courseName, c.completedAt ? formatDate(c.completedAt) : "Chưa hoàn thành", c.bestScore ?? "", c.completedAt ? (c.passed ? "Đạt" : "Chưa đạt") : ""] }))} />
      </SectionCard>
    </>
  );
}

export function ConductTab({ d, sites }: { d: EmployeeDetail; sites: { value: string; label: string }[] }) {
  const e = d.employee;
  const add = (kind: "reward" | "discipline") => d.can.write ? (
    <FormDialog title={kind === "reward" ? "Thêm khen thưởng" : "Thêm kỷ luật"} trigger={<Button variant="ghost" size="sm" className="h-7"><Plus aria-hidden className="size-3.5" />{kind === "reward" ? "Thêm khen thưởng" : "Thêm kỷ luật"}</Button>}>
      <SchemaForm schemaKey="conduct" fields={conductFields(kind, sites)} defaults={{ kind, eventDate: "", decisionNo: "", title: "", description: "", siteId: "" }}
        action={addConductAction.bind(null, e.id)} submitLabel="Lưu" successMessage={kind === "reward" ? "Đã thêm khen thưởng" : "Đã thêm kỷ luật"} />
    </FormDialog>
  ) : undefined;
  const siteName = (id: string | null) => sites.find((x) => x.value === id)?.label ?? "";
  return (
    <>
      <SectionCard id="khen-thuong" title="Khen thưởng" action={add("reward")}>
        <SimpleTable caption="Khen thưởng" columns={["Ngày", "Hình thức", "Nội dung", "Số quyết định", "Mục tiêu"]} empty="Chưa có khen thưởng."
          rows={d.rewards.map((r) => ({ key: r.id, cells: [formatDate(r.eventDate), r.title, r.description, r.decisionNo ?? "", siteName(r.siteId)] }))} />
      </SectionCard>
      <SectionCard id="ky-luat" title="Kỷ luật" action={add("discipline")}>
        <SimpleTable caption="Kỷ luật" columns={["Ngày", "Hình thức", "Hành vi", "Số quyết định", "Mục tiêu"]} empty="Chưa có kỷ luật."
          rows={d.disciplines.map((r) => ({ key: r.id, cells: [formatDate(r.eventDate), r.title, r.description, r.decisionNo ?? "", siteName(r.siteId)] }))} />
      </SectionCard>
    </>
  );
}

const LABOR_TYPE = { indefinite: "Không xác định thời hạn", definite: "Xác định thời hạn", probation: "Thử việc" } as const;
const CONTRACT_STATUS = { active: "Hiệu lực", expired: "Hết hạn", terminated: "Đã chấm dứt" } as const;

export function ContractTab({ d }: { d: EmployeeDetail }) {
  const contracts = d.contracts ?? [];
  return (
    <>
      <SectionCard id="hdld" title="Hợp đồng lao động">
        <SimpleTable caption="Hợp đồng lao động" columns={["Số HĐ", "Loại", "Ngày ký", "Từ", "Đến", "Trạng thái"]} empty="Chưa có hợp đồng."
          rows={contracts.map((c) => ({ key: c.id, cells: [<span key="n" className="font-mono">{c.contractNo}</span>, LABOR_TYPE[c.laborType], formatDate(c.signedDate), formatDate(c.effectiveFrom), c.effectiveTo ? formatDate(c.effectiveTo) : "—", c.status === "active" ? current : CONTRACT_STATUS[c.status]] }))} />
      </SectionCard>
      <SectionCard id="don-gia" title="Đơn giá theo giờ" description="Đề xuất – có khi triển khai module Lương (đợt 3).">
        <p className="text-sm text-muted-foreground">Chưa cấu hình đơn giá.</p>
      </SectionCard>
      <SectionCard id="bao-hiem" title="Bảo hiểm">
        <DefinitionList items={[
          { label: "Mã số BHXH", value: d.employee.socialInsuranceNo, mono: true },
          { label: "Sửa ở", value: <Link className="underline" href="?tab=ca-nhan#giay-to">Tab Cá nhân → Giấy tờ tùy thân</Link> },
        ]} />
      </SectionCard>
    </>
  );
}

export function ComplianceTab({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  return (
    <>
      <SectionCard id="tuan-thu" title="Kiểm tra điều kiện bảo vệ" description="Tự tính từ hồ sơ theo NĐ 96/2016 (sửa đổi) – pháp chế cần xác nhận văn bản áp dụng.">
        {d.isGuard ? (
          <ul className="divide-y text-sm">
            {d.compliance.map((c) => (
              <li key={c.key} className="flex items-start gap-2 py-2">
                {c.ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 text-status-on-time-fg" /> : <CircleX aria-hidden className="mt-0.5 size-4 text-status-missed-fg" />}
                <span className="flex-1"><span className="font-medium">{c.label}</span><span className="sr-only">{c.ok ? ": đạt" : ": chưa đạt"}</span><span className="block text-muted-foreground">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Không áp dụng cho nhân viên văn phòng.</p>}
      </SectionCard>
      <SectionCard id="giay-to-dinh-kem" title="Giấy tờ đính kèm" description="Tải tệp lên có ở đợt sau; đợt này xem và xóa.">
        <SimpleTable caption="Giấy tờ đính kèm" columns={["Loại", "Số", "Ngày cấp", "Hết hạn", "Tệp", ""]} empty="Chưa có giấy tờ."
          rows={d.documents.map((doc) => ({ key: doc.id, cells: [DOC_LABEL[doc.docType], doc.docNo ?? "", doc.issueDate ? formatDate(doc.issueDate) : "", doc.expiryDate ? formatDate(doc.expiryDate) : "", <span key="f" className="font-mono text-xs">{doc.fileName}</span>,
            d.can.write ? <DeleteDocumentButton key="x" employeeId={e.id} documentId={doc.id} label={DOC_LABEL[doc.docType]} /> : null] }))} />
      </SectionCard>
      <SectionCard id="lich-su-xuat" title="Lịch sử xuất lý lịch">
        <SimpleTable caption="Lịch sử xuất lý lịch" columns={["Thời điểm", "Người xuất", "Khách hàng", "Dự án"]} empty="Chưa xuất lý lịch lần nào."
          rows={d.exports.map((x) => ({ key: x.id, cells: [formatDateTime(x.exportedAt), x.exportedByName, x.customerName, x.projectName ?? ""] }))} />
      </SectionCard>
      <SectionCard id="tai-khoan" title="Tài khoản app">
        <DefinitionList items={[{ label: "Tên đăng nhập", value: d.account?.username, mono: true }, { label: "Vai trò", value: d.account?.roleLabel }]} />
      </SectionCard>
    </>
  );
}
```

`apps/web/src/app/(admin)/nhan-su/[id]/qualification-dialog.tsx` (nút xóa giấy tờ – client):
```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { removeDocumentAction } from "../actions";

export function DeleteDocumentButton({ employeeId, documentId, label }: { employeeId: string; documentId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" className="size-7" disabled={pending} aria-label={`Xóa ${label}`}><Trash2 aria-hidden className="size-4" /></Button>}
      title={`Xóa ${label}?`} description="Giấy tờ sẽ bị gỡ khỏi hồ sơ và điều kiện tuân thủ được tính lại. Thao tác được ghi vào audit log." confirmLabel="Xóa giấy tờ" destructive
      onConfirm={() => start(async () => {
        const res = await removeDocumentAction(employeeId, documentId);
        if (res.ok) { toast.success(`Đã xóa ${label}`); router.refresh(); } else toast.error(res.error);
      })} />
  );
}
```

`apps/web/src/app/(admin)/nhan-su/[id]/page.tsx`:
```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RecordLayout } from "@/components/patterns/record-layout";
import { getCtx } from "@/lib/data/context";
import { getEmployeeDetail } from "@/lib/data/employees";
import { guardPage } from "@/lib/data/page-guard";
import { inScope } from "@/lib/domain/permissions";
import { EmployeeHeader } from "./employee-header";
import { ComplianceTab, ConductTab, ContractTab, PersonalTab, TrainingTab, WorkTab } from "./tabs";

export const metadata: Metadata = { title: "Hồ sơ nhân viên" };

export default async function EmployeeDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getCtx("employee.read");
  const d = guardPage(() => getEmployeeDetail(ctx, id));
  if (sp.tab === "hop-dong-luong" && !d.can.sensitive) redirect("/khong-co-quyen");
  const branches = ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
  const sites = [...new Map(d.history.map((h) => [h.siteId, { value: h.siteId, label: h.siteName }])).values()];
  const tabs = [
    { value: "cong-tac", label: "Công tác", content: <WorkTab d={d} branches={branches} /> },
    { value: "ca-nhan", label: "Cá nhân", content: <PersonalTab d={d} /> },
    { value: "dao-tao", label: "Đào tạo & chứng chỉ", content: <TrainingTab d={d} /> },
    { value: "khen-thuong-ky-luat", label: "Khen thưởng & kỷ luật", content: <ConductTab d={d} sites={sites} /> },
    ...(d.can.sensitive ? [{ value: "hop-dong-luong", label: "Hợp đồng & lương", content: <ContractTab d={d} /> }] : []),
    { value: "ho-so-tuan-thu", label: "Hồ sơ & tuân thủ", content: <ComplianceTab d={d} /> },
  ];
  return <RecordLayout header={<EmployeeHeader d={d} />} tabs={tabs} activity={d.activity} users={d.userNames} />;
}
```

- [ ] **Step 8: Chạy E2E chi tiết + test còn lại của Task 2 → PASS**

Run: `corepack pnpm e2e --project=desktop tests/e2e/employee-detail.spec.ts tests/e2e/employees-list.spec.ts`
Expected: tất cả passed. Nếu `RecordLayout` (Radix Tabs) để nội dung tab ẩn vẫn nằm trong DOM khiến `page.content()` chứa "Hợp đồng lao động" ở tab khác – không xảy ra vì tab Hợp đồng không được truyền vào mảng; nếu vẫn thấy thì tìm chỗ khác đang in chuỗi đó.

- [ ] **Step 9: Commit**

```bash
git add apps/web/src apps/web/tests
git commit -m "feat(nhan-su): trang chi tiết hồ sơ 6 tab theo biểu mẫu, sửa từng section, ẩn tab nhạy cảm

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Form tạo hồ sơ (một trang dài theo thứ tự sơ yếu lý lịch)

**Files:**
- Create: `apps/web/src/app/(admin)/nhan-su/moi/page.tsx`, `employee-create-form.tsx`
- Test: `apps/web/tests/e2e/employee-create.spec.ts`

**Interfaces:**
- Consumes: `createEmployeeAction` (Task 3), field spec (Task 3), `RenderFields`, `FieldInput`, `selectClass` (Task 3), `FormSection`, `StickySaveBar`, `useUnsavedWarning` (1a), `ErrorSummary` (Task 3), `FORM_SCHEMAS.create`, `FIELD_LABEL`.
- Produces: route `/nhan-su/moi`. Section id theo thứ tự: `nhan-dang`, `giay-to`, `lien-he`, `khan-cap`, `gia-dinh`, `trinh-do`, `chung-chi-nvbv`, `vao-lam`.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/employee-create.spec.ts`:
```ts
import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

async function fillValid(page: Page) {
  await page.getByLabel(/^Họ và tên/).fill("Lương Văn Kiên");
  await page.getByLabel(/^Giới tính/).selectOption("male");
  await page.getByLabel(/^Ngày sinh/).fill("1994-07-12");
  await page.getByLabel(/^Nơi sinh/).fill("Thái Bình");
  await page.getByLabel(/^Quê quán/).fill("Thái Bình");
  await page.getByLabel(/^Dân tộc/).fill("Kinh");
  await page.locator("#idIssueDate").fill("2022-03-01");
  await page.getByLabel(/^Nơi cấp/).fill("Cục CS QLHC về TTXH");
  await page.locator("#phone").fill("0987654321");
  await page.getByLabel(/^Địa chỉ thường trú/).fill("Thái Bình");
  await page.getByLabel(/^Nơi ở hiện tại/).fill("Long Biên, Hà Nội");
  await page.locator("#emergencyName").fill("Lương Thị Mai");
  await page.locator("#emergencyRelation").fill("Vợ");
  await page.locator("#emergencyPhone").fill("0987000111");
  await page.getByLabel(/^Học vấn phổ thông/).selectOption("upper_secondary");
  await page.getByLabel(/^Chi nhánh/).selectOption(IDS.branches.hn);
  await page.getByLabel(/^Chức danh/).fill("Nhân viên bảo vệ");
  await page.getByLabel(/^Ngày vào làm/).fill("2026-12-08");
}

test("tạo hồ sơ thiếu CCCD → báo lỗi đúng trường → sửa → lưu → có trong danh sách và dòng thời gian", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/moi");
  await expect(page.getByRole("group").first()).toHaveAccessibleName("Nhận dạng");
  await fillValid(page);
  await page.getByRole("button", { name: "Tạo hồ sơ" }).click();

  const idInput = page.locator("#idNumber");
  await expect(idInput).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#idNumber-loi")).toHaveText("Số CCCD gồm 12 chữ số");
  await expect(page.getByRole("alert").filter({ hasText: "Có 1 trường cần sửa" })).toBeVisible();

  await idInput.fill("999555666777");
  await page.getByRole("button", { name: "Thêm người" }).click();
  await page.locator("#family-0-relation").fill("Bố");
  await page.locator("#family-0-fullName").fill("Lương Văn Hòa");
  await page.getByRole("button", { name: "Tạo hồ sơ" }).click();

  await expect(page).toHaveURL(/\/nhan-su\/e-\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Lương Văn Kiên" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText("Tạo hồ sơ")).toBeVisible();
  await page.getByRole("tab", { name: "Cá nhân" }).click();
  await expect(page.locator("#gia-dinh").getByText("Lương Văn Hòa")).toBeVisible();

  await page.goto("/nhan-su?q=Lương Văn Kiên");
  await expect(page.getByText("1 kết quả")).toBeVisible();
});

test("CCCD trùng với hồ sơ có sẵn bị chặn từ server", async ({ page }) => {
  const { seedNow } = await import("./seed-expect");
  const existing = seedNow().employees[0]!;
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/moi");
  await fillValid(page);
  await page.locator("#idNumber").fill(existing.idNumber);
  await page.getByRole("button", { name: "Tạo hồ sơ" }).click();
  await expect(page.locator("#idNumber-loi")).toContainText(`đã có trong hồ sơ ${existing.code}`);
});

test("chỉ huy không vào được trang tạo hồ sơ", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/nhan-su/moi");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt form**

`apps/web/src/app/(admin)/nhan-su/moi/employee-create-form.tsx`:
```tsx
"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type FieldValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ErrorSummary } from "@/components/patterns/error-summary";
import { FormSection } from "@/components/patterns/field";
import { FieldInput, RenderFields, type FieldSpec } from "@/components/patterns/schema-form";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { createEmployeeSchema, FIELD_LABEL } from "@/lib/domain/employee-schema";
import { CONTACT_FIELDS, EDUCATION_FIELDS, EMERGENCY_FIELDS, GUARD_CERT_FIELDS, IDENTITY_FIELDS, ID_DOC_FIELDS, positionFields } from "../field-specs";
import { createEmployeeAction } from "../actions";

const SECTIONS = [
  { id: "nhan-dang", title: "Nhận dạng" }, { id: "giay-to", title: "Giấy tờ tùy thân" }, { id: "lien-he", title: "Liên hệ và địa chỉ" },
  { id: "khan-cap", title: "Liên hệ khẩn cấp" }, { id: "gia-dinh", title: "Quan hệ gia đình" }, { id: "trinh-do", title: "Trình độ" },
  { id: "chung-chi-nvbv", title: "Chứng chỉ nghiệp vụ bảo vệ" }, { id: "vao-lam", title: "Vào làm" },
] as const;

const FAMILY_FIELDS: FieldSpec[] = [
  { name: "relation", label: "Quan hệ", type: "text", required: true },
  { name: "fullName", label: "Họ tên", type: "text", required: true },
  { name: "birthYear", label: "Năm sinh", type: "number" },
  { name: "occupation", label: "Nghề nghiệp", type: "text" },
  { name: "address", label: "Nơi ở", type: "text" },
];

const EMPTY = {
  fullName: "", gender: "", dob: "", birthPlace: "", hometown: "", ethnicity: "", nationality: "Việt Nam",
  idNumber: "", idIssueDate: "", idIssuePlace: "", socialInsuranceNo: "", phone: "", email: "", permanentAddress: "", currentAddress: "",
  emergencyName: "", emergencyRelation: "", emergencyPhone: "", family: [] as Record<string, string>[],
  educationLevel: "", professionalLevel: "", certDocNo: "", certIssuer: "", certIssueDate: "", certExpiryDate: "", branchId: "", jobTitle: "Nhân viên bảo vệ", hireDate: "",
};

export function EmployeeCreateForm({ branches }: { branches: { value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [summary, setSummary] = useState<Record<string, string>>({});
  const form = useForm<FieldValues>({ resolver: zodResolver(createEmployeeSchema as never), defaultValues: { ...EMPTY, branchId: branches.length === 1 ? branches[0]!.value : "" } });
  const family = useFieldArray({ control: form.control, name: "family" });
  const dirty = form.formState.isDirty;
  useUnsavedWarning(dirty && !pending);

  const collect = (errors: FieldValues, prefix = ""): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(errors)) {
      const key = prefix ? `${prefix}-${k}` : k;
      if (v && typeof v === "object" && "message" in v && typeof v.message === "string") out[key] = v.message;
      else if (v && typeof v === "object") Object.assign(out, collect(v as FieldValues, key));
    }
    return out;
  };

  const onSubmit = form.handleSubmit(
    () => start(async () => {
      setSummary({});
      const res = await createEmployeeAction(form.getValues());
      if (!res.ok) {
        if (res.fieldErrors) {
          for (const [k, m] of Object.entries(res.fieldErrors)) form.setError(k, { message: m });
          setSummary(Object.fromEntries(Object.entries(res.fieldErrors).map(([k, m]) => [k.replaceAll(".", "-"), m])));
        } else toast.error(res.error);
        return;
      }
      toast.success(`Đã tạo hồ sơ ${res.data.code}`);
      form.reset(form.getValues());
      router.push(`/nhan-su/${res.data.id}`);
    }),
    (errors) => setSummary(collect(errors)),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Mục lục form" className="hidden lg:block">
        <ol className="sticky top-20 space-y-1 text-sm">
          {SECTIONS.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className="block rounded px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">{i + 1}. {s.title}</a></li>)}
        </ol>
      </nav>
      <div className="min-w-0 space-y-6">
        <ErrorSummary errors={summary} labels={{ ...FIELD_LABEL, certDocNo: "Số chứng chỉ", certIssuer: "Cơ quan cấp", certIssueDate: "Ngày cấp chứng chỉ", certExpiryDate: "Ngày hết hạn chứng chỉ" }} />
        <FormSection id="nhan-dang" title="Nhận dạng"><RenderFields fields={IDENTITY_FIELDS} form={form} /></FormSection>
        <FormSection id="giay-to" title="Giấy tờ tùy thân"><RenderFields fields={ID_DOC_FIELDS} form={form} /></FormSection>
        <FormSection id="lien-he" title="Liên hệ và địa chỉ"><RenderFields fields={CONTACT_FIELDS} form={form} /></FormSection>
        <FormSection id="khan-cap" title="Liên hệ khẩn cấp" description="Người được báo khi có sự cố trong ca trực."><RenderFields fields={EMERGENCY_FIELDS} form={form} /></FormSection>
        <FormSection id="gia-dinh" title="Quan hệ gia đình" description="Bố, mẹ, vợ/chồng, con – theo sơ yếu lý lịch.">
          {family.fields.map((f, i) => (
            <div key={f.id} className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Người thứ {i + 1}</p>
                <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => family.remove(i)}><Trash2 aria-hidden className="size-3.5" />Bỏ người này</Button></div>
              {FAMILY_FIELDS.map((spec) => <FieldInput key={spec.name} spec={{ ...spec, name: `family.${i}.${spec.name}` }} form={form} id={`family-${i}-${spec.name}`} />)}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => family.append({ relation: "", fullName: "", birthYear: "", occupation: "", address: "" })}><Plus aria-hidden className="size-4" />Thêm người</Button>
        </FormSection>
        <FormSection id="trinh-do" title="Trình độ"><RenderFields fields={EDUCATION_FIELDS} form={form} /></FormSection>
        <FormSection id="chung-chi-nvbv" title="Chứng chỉ nghiệp vụ bảo vệ" description="Để trống cả mục nếu chưa có chứng chỉ."><RenderFields fields={GUARD_CERT_FIELDS} form={form} /></FormSection>
        <FormSection id="vao-lam" title="Vào làm"><RenderFields fields={positionFields(branches)} form={form} /></FormSection>
        <StickySaveBar visible={dirty} saving={pending} submitLabel="Tạo hồ sơ" onCancel={() => { form.reset(); setSummary({}); router.push("/nhan-su"); }} />
      </div>
    </form>
  );
}
```
Lưu ý: trường mảng dùng `id` dạng `family-0-relation` để neo được từ `ErrorSummary` (khóa lỗi `family.0.relation` được đổi `.` → `-`). `FieldInput` nhận `id` riêng nên label vẫn gắn đúng.

`apps/web/src/app/(admin)/nhan-su/moi/page.tsx`:
```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { inScope } from "@/lib/domain/permissions";
import { EmployeeCreateForm } from "./employee-create-form";

export const metadata = { title: "Tạo hồ sơ nhân sự" };

export default async function CreateEmployeePage() {
  const ctx = await getCtx("employee.write");
  const branches = ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
  return (
    <>
      <PageHeader title="Tạo hồ sơ nhân sự" description="Nhập theo thứ tự sơ yếu lý lịch. Trường có dấu * là bắt buộc." />
      <EmployeeCreateForm branches={branches} />
    </>
  );
}
```

- [ ] **Step 4: Chạy E2E → PASS.** `corepack pnpm e2e --project=desktop tests/e2e/employee-create.spec.ts`

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(admin\)/nhan-su/moi apps/web/tests/e2e/employee-create.spec.ts
git commit -m "feat(nhan-su): form tạo hồ sơ theo thứ tự sơ yếu lý lịch, tóm tắt lỗi, mục lục neo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Kịch bản bằng cấp, khen thưởng và tuân thủ trên giao diện

**Files:**
- Test: `apps/web/tests/e2e/employee-records.spec.ts`
- Modify (nếu test lộ lỗi): `apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx`

**Interfaces:**
- Consumes: toàn bộ Task 1–4. Không tạo API mới – task này kiểm luồng ghi qua dialog và sự phản chiếu sang header, checklist, danh sách. Kịch bản "xuất hiện trên phiếu lý lịch" kiểm ở Task 6.

- [ ] **Step 1: Viết E2E**

`apps/web/tests/e2e/employee-records.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));
const idOf = (code: string) => seedNow().employees.find((e) => e.code === code)!.id;

test("thêm chứng chỉ PCCC và khen thưởng hiện đúng tab, ghi dòng thời gian", async ({ page }) => {
  const id = idOf("NV0010");
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${id}?tab=dao-tao`);
  await page.locator("#bang-cap").getByRole("button", { name: "Thêm bằng cấp" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Tên bằng cấp/).fill("Chứng nhận huấn luyện PCCC cơ sở");
  await dlg.getByLabel(/^Nơi cấp/).fill("Cảnh sát PCCC Hà Nội");
  await dlg.getByLabel(/^Ngày cấp/).fill("2026-11-20");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#bang-cap").getByText("Chứng nhận huấn luyện PCCC cơ sở")).toBeVisible();

  await page.getByRole("tab", { name: "Khen thưởng & kỷ luật" }).click();
  await page.locator("#khen-thuong").getByRole("button", { name: "Thêm khen thưởng" }).click();
  await dlg.getByLabel(/^Ngày/).first().fill("2026-12-05");
  await dlg.getByLabel(/^Hình thức/).fill("Giấy khen");
  await dlg.getByLabel(/^Nội dung khen thưởng/).fill("Phát hiện và ngăn chặn kẻ gian đột nhập kho");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#khen-thuong").getByText("Phát hiện và ngăn chặn kẻ gian đột nhập kho")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText("Thêm khen thưởng: Giấy khen")).toBeVisible();
});

test("dialog chặn ngày hết hạn trước ngày cấp", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0010")}?tab=dao-tao`);
  await page.locator("#bang-cap").getByRole("button", { name: "Thêm bằng cấp" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Tên bằng cấp/).fill("Chứng chỉ sơ cứu");
  await dlg.getByLabel(/^Nơi cấp/).fill("Hội Chữ thập đỏ");
  await dlg.getByLabel(/^Ngày cấp/).fill("2026-11-20");
  await dlg.getByLabel(/^Ngày hết hạn/).fill("2026-01-01");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(dlg.getByText("Ngày hết hạn phải sau ngày cấp")).toBeVisible();
});

test("tuân thủ: hạn chứng chỉ còn 20 ngày + xóa giấy khám → chip, checklist, bộ lọc danh sách", async ({ page }) => {
  const id = idOf("NV0010");
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${id}?tab=dao-tao`);
  await page.locator("#chung-chi-nvbv").getByRole("button", { name: "Sửa" }).click();
  await page.getByRole("dialog").getByLabel(/^Ngày hết hạn/).fill("2026-12-30");
  await page.getByRole("dialog").getByRole("button", { name: "Lưu chứng chỉ" }).click();
  await expect(page.getByText("Chứng chỉ NVBV sắp hết hạn")).toBeVisible();

  await page.getByRole("tab", { name: "Hồ sơ & tuân thủ" }).click();
  await page.locator("#giay-to-dinh-kem").getByRole("button", { name: "Xóa Giấy khám sức khỏe" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xóa giấy tờ" }).click();
  const check = page.locator("#tuan-thu");
  await expect(check.getByText("Giấy khám sức khỏe: chưa đạt")).toBeAttached();
  await expect(check.getByText("Chưa nộp")).toBeVisible();
  await expect(page.getByText(/Thiếu \d+ điều kiện/)).toBeVisible();

  await page.goto("/nhan-su?f.certStatus=expiring");
  await expect(page.getByRole("cell", { name: "NV0010" })).toBeVisible();
});
```

- [ ] **Step 2: Chạy E2E**

Run: `corepack pnpm e2e --project=desktop tests/e2e/employee-records.spec.ts`
Expected: PASS. Nếu fail, sửa ở tab/dialog (không sửa test để né): lỗi thường gặp là nhãn trùng nhau giữa nhiều field "Ngày" → dùng nhãn cụ thể hơn trong `conductFields` ("Ngày khen thưởng"/"Ngày kỷ luật") và cập nhật selector tương ứng.

- [ ] **Step 3: Commit**

```bash
git add apps/web
git commit -m "test(e2e): bằng cấp, khen thưởng, kiểm tra điều kiện bảo vệ trên hồ sơ

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```


---

### Task 6: Xuất lý lịch cho khách hàng (chọn người → xem trước phiếu → ghi nhận và in)

**Files:**
- Create: `apps/web/src/lib/domain/company.ts`, `apps/web/src/lib/data/profiles.ts`
- Create: `apps/web/src/app/(admin)/nhan-su/ly-lich/page.tsx`, `profile-preview.tsx`, `actions.ts`
- Test: `apps/web/tests/unit/profiles.test.ts`, `apps/web/tests/e2e/profile-export.spec.ts`

**Interfaces:**
- Consumes: `assertEmployeeInScope`, `requirePerm` (Task 1), `listEmployeeRows`, `EmployeeTable` (Task 2), `withCtx`, `recordAudit`, `nextId`, `maskIdNumber`, `EDUCATION_LABEL`, `formatTenure`, `can`, `inScope`.
- Produces:
  - `company.ts`: `COMPANY = { name: "Công ty Dịch vụ Bảo vệ (demo)", hotline: "1900 0000 (demo)" } as const`.
  - `profiles.ts`:
    ```ts
    export const PROFILE_GROUPS: readonly { key: ProfileGroupKey; label: string }[]; // 7 nhóm R2, đúng thứ tự spec 6.3
    export type ProfileGroupKey = "personal" | "qualifications" | "training" | "tenure" | "sites" | "rewards" | "disciplines";
    export interface ProfileSheet {
      employeeId: ID; code: string; fullName: string; genderLabel: string; dob: ISODate; hometown: string; currentAddress: string; idNumber: string; jobTitle: string; branchName: string;
      educationLabel: string; professionalLevel: string | null;
      qualifications: { name: string; docNo: string | null; issuer: string; issueDate: ISODate; expiryDate: ISODate | null }[];
      training: { courseName: string; completedAt: ISODate; score: number | null; passed: boolean }[];
      hireDate: ISODate; tenure: string;
      sites: { siteName: string; customerName: string; address: string; from: ISODate; to: ISODate | null; role: string }[];
      rewards: { date: ISODate; title: string; description: string; decisionNo: string | null }[];
      disciplines: { date: ISODate; title: string; description: string; decisionNo: string | null }[];
    }
    export interface ExportTarget { customerId: ID; customerName: string; projects: { id: ID; name: string }[] }
    export function buildProfileSheets(ctx: Ctx, ids: ID[]): ProfileSheet[];   // tối đa 50 người, bỏ trùng
    export function exportTargets(ctx: Ctx): ExportTarget[];
    export function recordProfileExport(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }>;
    // raw: { employeeIds: string[]; customerId: string; projectId: string; hiddenGroups: ProfileGroupKey[]; showIdNumber: boolean }
    ```
  - Server action `recordProfileExportAction(values)`; route `/nhan-su/ly-lich?ids=<id,id>`.

- [ ] **Step 1: Viết unit test (fail)**

`apps/web/tests/unit/profiles.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { buildProfileSheets, exportTargets, PROFILE_GROUPS, recordProfileExport } from "@/lib/data/profiles";
import { getEmployeeDetail } from "@/lib/data/employees";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const id = (code: string) => getDb().employees.find((e) => e.code === code)!.id;

describe("lý lịch", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("đủ 7 nhóm R2 theo đúng thứ tự", () => {
    expect(PROFILE_GROUPS.map((g) => g.label)).toEqual([
      "Thông tin cá nhân", "Trình độ, bằng cấp, chứng chỉ", "Các khóa đào tạo đã tham gia", "Thâm niên", "Các mục tiêu đã làm", "Khen thưởng", "Kỷ luật",
    ]);
  });
  it("phiếu lấy đúng dữ liệu hồ sơ; chỉ khóa đã hoàn thành; mục tiêu mới nhất trước", () => {
    const [sheet] = buildProfileSheets(ctxFor(IDS.users.hr), [id("NV0002")]);
    const db = getDb();
    const done = db.courseResults.filter((c) => c.employeeId === id("NV0002") && c.completedAt);
    expect(sheet!.training).toHaveLength(done.length);
    expect(sheet!.qualifications.some((q) => q.name === "Chứng chỉ nghiệp vụ bảo vệ")).toBe(true);
    const froms = sheet!.sites.map((s) => s.from);
    expect([...froms].sort().reverse()).toEqual(froms);
  });
  it("người không có quyền dữ liệu nhạy cảm thấy CCCD bị che", () => {
    const [sheet] = buildProfileSheets(ctxFor(IDS.users.managerHn), [id("NV0002")]);
    expect(sheet!.idNumber).toMatch(/^999•+\d{3}$/);
  });
  it("chỉ huy không có quyền xuất lý lịch", () => {
    expect(() => buildProfileSheets(ctxFor(IDS.users.commanderS1), [id("NV0002")])).toThrow(ForbiddenError);
  });
  it("quản lý HN chỉ thấy KH của chi nhánh HN", () => {
    expect(exportTargets(ctxFor(IDS.users.managerHn)).map((t) => t.customerName)).toEqual(["An Phú Land (demo)", "Hòa Bình Mart (demo)"]);
  });
  it("ghi nhận xuất: lưu lịch sử trên từng hồ sơ, audit từng người; dự án phải thuộc KH", () => {
    const ctx = ctxFor(IDS.users.hr);
    const ids = [id("NV0002"), id("NV0003"), id("NV0004")];
    const bad = recordProfileExport(ctx, { employeeIds: ids, customerId: "c-01", projectId: IDS.projects.p3, hiddenGroups: [], showIdNumber: false });
    expect(bad.ok).toBe(false);
    const res = recordProfileExport(ctx, { employeeIds: ids, customerId: "c-01", projectId: IDS.projects.p1, hiddenGroups: ["disciplines"], showIdNumber: false });
    expect(res.ok).toBe(true);
    const d = getEmployeeDetail(ctx, ids[1]!);
    expect(d.exports[0]).toMatchObject({ customerName: "An Phú Land (demo)", exportedByName: "Phòng Nhân sự" });
    expect(d.activity[0]!.summary).toBe("Xuất lý lịch cho An Phú Land (demo)");
  });
  it("thiếu khách hàng thì báo lỗi trường", () => {
    const res = recordProfileExport(ctxFor(IDS.users.hr), { employeeIds: [id("NV0002")], customerId: "", projectId: "", hiddenGroups: [], showIdNumber: false });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.customerId).toBe("Chọn khách hàng nhận lý lịch");
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `company.ts` và `profiles.ts`**

`apps/web/src/lib/domain/company.ts`:
```ts
export const COMPANY = { name: "Công ty Dịch vụ Bảo vệ (demo)", hotline: "1900 0000 (demo)" } as const;
```

`apps/web/src/lib/data/profiles.ts`:
```ts
import { z } from "zod";
import { EDUCATION_LABEL, formatTenure } from "@/lib/domain/employee";
import { maskIdNumber } from "@/lib/domain/employee-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import { nextId } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import type { ActionResult } from "./errors";
import { assertEmployeeInScope, requirePerm } from "./guards";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type ProfileGroupKey = "personal" | "qualifications" | "training" | "tenure" | "sites" | "rewards" | "disciplines";
export const PROFILE_GROUPS: readonly { key: ProfileGroupKey; label: string }[] = [
  { key: "personal", label: "Thông tin cá nhân" },
  { key: "qualifications", label: "Trình độ, bằng cấp, chứng chỉ" },
  { key: "training", label: "Các khóa đào tạo đã tham gia" },
  { key: "tenure", label: "Thâm niên" },
  { key: "sites", label: "Các mục tiêu đã làm" },
  { key: "rewards", label: "Khen thưởng" },
  { key: "disciplines", label: "Kỷ luật" },
];

export interface ProfileSheet {
  employeeId: ID; code: string; fullName: string; genderLabel: string; dob: ISODate; hometown: string; currentAddress: string; idNumber: string; jobTitle: string; branchName: string;
  educationLabel: string; professionalLevel: string | null;
  qualifications: { name: string; docNo: string | null; issuer: string; issueDate: ISODate; expiryDate: ISODate | null }[];
  training: { courseName: string; completedAt: ISODate; score: number | null; passed: boolean }[];
  hireDate: ISODate; tenure: string;
  sites: { siteName: string; customerName: string; address: string; from: ISODate; to: ISODate | null; role: string }[];
  rewards: { date: ISODate; title: string; description: string; decisionNo: string | null }[];
  disciplines: { date: ISODate; title: string; description: string; decisionNo: string | null }[];
}
export interface ExportTarget { customerId: ID; customerName: string; projects: { id: ID; name: string }[] }

export function buildProfileSheets(ctx: Ctx, ids: ID[]): ProfileSheet[] {
  requirePerm(ctx, "profile.export");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const sensitive = can(ctx.user, "employee.read_sensitive");
  return [...new Set(ids)].slice(0, 50).map((id) => {
    const e = assertEmployeeInScope(ctx, id);
    const conduct = db.conduct.filter((c) => c.employeeId === id).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    const toRow = (c: (typeof conduct)[number]) => ({ date: c.eventDate, title: c.title, description: c.description, decisionNo: c.decisionNo });
    return {
      employeeId: id, code: e.code, fullName: e.fullName, genderLabel: e.gender === "male" ? "Nam" : "Nữ", dob: e.dob, hometown: e.hometown,
      currentAddress: e.currentAddress, idNumber: sensitive ? e.idNumber : maskIdNumber(e.idNumber), jobTitle: e.jobTitle,
      branchName: db.branches.find((b) => b.id === e.branchId)?.name ?? "",
      educationLabel: EDUCATION_LABEL[e.educationLevel], professionalLevel: e.professionalLevel,
      qualifications: db.qualifications.filter((q) => q.employeeId === id).sort((a, b) => b.issueDate.localeCompare(a.issueDate))
        .map((q) => ({ name: q.name, docNo: q.docNo, issuer: q.issuer, issueDate: q.issueDate, expiryDate: q.expiryDate })),
      training: db.courseResults.filter((c) => c.employeeId === id && c.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
        .map((c) => ({ courseName: c.courseName, completedAt: c.completedAt!, score: c.bestScore, passed: c.passed })),
      hireDate: e.hireDate, tenure: formatTenure(e.hireDate, e.terminationDate ?? today),
      sites: db.assignments.filter((a) => a.employeeId === id).sort((a, b) => b.startDate.localeCompare(a.startDate)).map((a) => {
        const s = db.sites.find((x) => x.id === a.siteId)!;
        return { siteName: s.name, customerName: db.customers.find((c) => c.id === s.customerId)?.name ?? "", address: s.address, from: a.startDate, to: a.endDate, role: a.assignmentRole === "commander" ? "Chỉ huy" : "Bảo vệ" };
      }),
      rewards: conduct.filter((c) => c.kind === "reward").map(toRow),
      disciplines: conduct.filter((c) => c.kind === "discipline").map(toRow),
    };
  });
}

export function exportTargets(ctx: Ctx): ExportTarget[] {
  requirePerm(ctx, "profile.export");
  const { db } = ctx;
  return db.customers
    .filter((c) => inScope(ctx.user.scope, { branchId: c.branchId, siteIds: db.sites.filter((s) => s.customerId === c.id).map((s) => s.id) }))
    .map((c) => ({ customerId: c.id, customerName: c.name, projects: db.projects.filter((p) => p.customerId === c.id).map((p) => ({ id: p.id, name: p.name })) }));
}

const exportSchema = z.object({
  employeeIds: z.array(z.string()).min(1, "Chọn ít nhất một nhân viên"),
  customerId: z.string().min(1, "Chọn khách hàng nhận lý lịch"),
  projectId: z.string().transform((v) => v || null),
  hiddenGroups: z.array(z.enum(["personal", "qualifications", "training", "tenure", "sites", "rewards", "disciplines"])),
  showIdNumber: z.boolean(),
});

export function recordProfileExport(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "profile.export");
  const parsed = exportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const target = exportTargets(ctx).find((t) => t.customerId === v.customerId);
  if (!target) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { customerId: "Khách hàng ngoài phạm vi của bạn" } };
  if (v.projectId && !target.projects.some((p) => p.id === v.projectId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { projectId: "Dự án không thuộc khách hàng đã chọn" } };
  for (const id of v.employeeIds) assertEmployeeInScope(ctx, id);
  const hiddenGroups = [...v.hiddenGroups, ...(v.showIdNumber ? [] : ["id_number"])];
  const record = { id: nextId("px"), exportedBy: ctx.user.id, customerId: v.customerId, projectId: v.projectId, employeeIds: v.employeeIds, hiddenGroups, exportedAt: toIsoVn(ctx.now) };
  ctx.db.exports.push(record);
  for (const id of v.employeeIds) {
    recordAudit(ctx.db, { userId: ctx.user.id, action: "profile.export", entityType: "employee", entityId: id, summary: `Xuất lý lịch cho ${target.customerName}`, before: null, after: { exportId: record.id, hiddenGroups } });
  }
  return { ok: true, data: { id: record.id } };
}
```

- [ ] **Step 4: Chạy unit test → PASS.**

- [ ] **Step 5: Viết E2E (fail)**

`apps/web/tests/e2e/profile-export.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { PROFILE_GROUPS } from "@/lib/data/profiles";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.addInitScript(() => { window.print = () => { (window as unknown as { __printed: number }).__printed = ((window as unknown as { __printed?: number }).__printed ?? 0) + 1; }; });
});

test("chọn 3 người → xem trước đủ 7 nhóm mỗi người → ghi nhận → lịch sử xuất trên hồ sơ", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su");
  const rows = page.getByRole("row");
  for (const i of [1, 2, 3]) await rows.nth(i).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Xuất lý lịch (3)" }).click();
  await expect(page).toHaveURL(/\/nhan-su\/ly-lich\?ids=/);
  expect(new URL(page.url()).searchParams.get("ids")!.split(",")).toHaveLength(3);

  const sheets = page.getByRole("article");
  await expect(sheets).toHaveCount(3);
  for (const i of [0, 1, 2]) {
    await expect(sheets.nth(i).getByRole("heading", { level: 3 })).toHaveText([...PROFILE_GROUPS.map((g) => g.label), "Xác nhận của Công ty"]);
  }

  await page.getByRole("button", { name: "Ghi nhận và in" }).click();
  await expect(page.getByText("Chọn khách hàng nhận lý lịch")).toBeVisible();
  await page.getByLabel("Khách hàng nhận").selectOption({ label: "An Phú Land (demo)" });
  await page.getByLabel("Dự án").selectOption({ label: "Bảo vệ tòa nhà An Phú 2026" });
  await page.getByRole("checkbox", { name: "Kỷ luật" }).uncheck();
  await expect(sheets.first().getByRole("heading", { name: "Kỷ luật" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ghi nhận và in" }).click();
  await expect(page.getByText("Đã ghi nhận xuất lý lịch cho An Phú Land (demo)")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __printed?: number }).__printed)).toBe(1);

  const firstId = new URL(page.url()).searchParams.get("ids")!.split(",")[0]!;
  await page.goto(`/nhan-su/${firstId}?tab=ho-so-tuan-thu`);
  const history = page.locator("#lich-su-xuat");
  await expect(history.getByText("An Phú Land (demo)")).toBeVisible();
  await expect(history.getByText("Phòng Nhân sự")).toBeVisible();
});

test("chứng chỉ NVBV và khen thưởng vừa thêm xuất hiện trên phiếu", async ({ page }) => {
  const nv = seedNow().employees.find((e) => e.code === "NV0036")!; // nhân viên văn phòng, chưa có chứng chỉ NVBV
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${nv.id}?tab=dao-tao`);
  await page.locator("#chung-chi-nvbv").getByRole("button", { name: "Thêm chứng chỉ NVBV" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Số hiệu/).fill("NVBV-77777");
  await dlg.getByLabel(/^Nơi cấp/).fill("Phòng PC06");
  await dlg.getByLabel(/^Ngày cấp/).fill("2026-11-01");
  await dlg.getByLabel(/^Ngày hết hạn/).fill("2031-11-01");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#chung-chi-nvbv").getByText("NVBV-77777")).toBeVisible();

  await page.getByRole("tab", { name: "Khen thưởng & kỷ luật" }).click();
  await page.locator("#khen-thuong").getByRole("button", { name: "Thêm khen thưởng" }).click();
  await dlg.getByLabel(/^Ngày/).first().fill("2026-12-01");
  await dlg.getByLabel(/^Hình thức/).fill("Giấy khen");
  await dlg.getByLabel(/^Nội dung khen thưởng/).fill("Hoàn thành xuất sắc đợt kiểm tra PCCC");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#khen-thuong").getByText("Hoàn thành xuất sắc đợt kiểm tra PCCC")).toBeVisible();

  await page.goto(`/nhan-su/ly-lich?ids=${nv.id}`);
  const sheet = page.getByRole("article");
  await expect(sheet.getByText("NVBV-77777")).toBeVisible();
  await expect(sheet.getByText("Hoàn thành xuất sắc đợt kiểm tra PCCC")).toBeVisible();
});

test("không chọn ai thì trang hiện danh sách để chọn", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/ly-lich");
  await expect(page.getByText("Chọn nhân viên trong bảng rồi bấm Xuất lý lịch.")).toBeVisible();
  await expect(page.getByPlaceholder("Tìm theo tên, mã NV, số điện thoại")).toBeVisible();
});
```

- [ ] **Step 6: Cài đặt action, trang, xem trước**

`apps/web/src/app/(admin)/nhan-su/ly-lich/actions.ts`:
```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { recordProfileExport } from "@/lib/data/profiles";

export async function recordProfileExportAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => recordProfileExport(ctx, values));
  if (res.ok) for (const id of (values.employeeIds as string[]) ?? []) revalidatePath(`/nhan-su/${id}`);
  return res;
}
```

`apps/web/src/app/(admin)/nhan-su/ly-lich/profile-preview.tsx`:
```tsx
"use client";
import { useState, useTransition } from "react";
import { Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { COMPANY } from "@/lib/domain/company";
import { formatDate } from "@/lib/domain/format";
import type { ExportTarget, ProfileGroupKey, ProfileSheet } from "@/lib/data/profiles";
import { PROFILE_GROUPS } from "@/lib/data/profiles";
import { recordProfileExportAction } from "./actions";

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return <section className="space-y-2 break-inside-avoid"><h3 className="border-b pb-1 text-sm font-semibold uppercase tracking-wide">{label}</h3>{children}</section>;
}
const none = <p className="text-sm text-muted-foreground">Không có.</p>;

export function ProfilePreview({ sheets, targets, preparedBy, today }: { sheets: ProfileSheet[]; targets: ExportTarget[]; preparedBy: string; today: string }) {
  const [hidden, setHidden] = useState<ProfileGroupKey[]>([]);
  const [showId, setShowId] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const target = targets.find((t) => t.customerId === customerId);
  const visible = (k: ProfileGroupKey) => !hidden.includes(k);

  const submit = () => start(async () => {
    const res = await recordProfileExportAction({ employeeIds: sheets.map((s) => s.employeeId), customerId, projectId, hiddenGroups: hidden, showIdNumber: showId });
    if (!res.ok) { setErrors(res.fieldErrors ?? {}); if (!res.fieldErrors) toast.error(res.error); return; }
    setErrors({});
    toast.success(`Đã ghi nhận xuất lý lịch cho ${target?.customerName ?? ""}`);
    window.print();
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
      <aside aria-label="Tùy chọn xuất" className="no-print space-y-4 xl:sticky xl:top-20 xl:self-start">
        <div className="space-y-4 rounded-xl border bg-card p-4">
          <Field label="Khách hàng nhận" htmlFor="kh" required error={errors.customerId}>
            <select id="kh" className={selectClass} value={customerId} aria-invalid={errors.customerId ? true : undefined} aria-describedby={errors.customerId ? "kh-loi" : undefined}
              onChange={(e) => { setCustomerId(e.target.value); setProjectId(""); }}>
              <option value="">Chọn…</option>
              {targets.map((t) => <option key={t.customerId} value={t.customerId}>{t.customerName}</option>)}
            </select>
          </Field>
          <Field label="Dự án" htmlFor="da" error={errors.projectId}>
            <select id="da" className={selectClass} value={projectId} disabled={!target} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Không ghi dự án</option>
              {target?.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Nhóm thông tin trên phiếu</legend>
            {PROFILE_GROUPS.map((g) => (
              <div key={g.key} className="flex items-center gap-2">
                <Checkbox id={`nhom-${g.key}`} checked={visible(g.key)} onCheckedChange={(v) => setHidden((h) => (v ? h.filter((x) => x !== g.key) : [...h, g.key]))} />
                <Label htmlFor={`nhom-${g.key}`} className="font-normal">{g.label}</Label>
              </div>
            ))}
          </fieldset>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="hien-cccd" className="font-normal">Hiện số CCCD</Label>
            <Switch id="hien-cccd" checked={showId} onCheckedChange={setShowId} />
          </div>
          <p className="text-xs text-muted-foreground">Việc ghi CCCD và kỷ luật lên phiếu gửi KH đang chờ pháp chế xác nhận (câu B4, B5).</p>
          <Button className="w-full" onClick={submit} disabled={pending}><Printer aria-hidden className="size-4" />Ghi nhận và in</Button>
          <p className="text-xs text-muted-foreground">Trong hộp thoại in, chọn “Lưu thành PDF” để có tệp gửi khách hàng.</p>
        </div>
      </aside>
      <div className="space-y-6">
        {sheets.map((s) => (
          <article key={s.employeeId} aria-label={`Phiếu lý lịch ${s.fullName}`} className="space-y-5 rounded-xl border bg-card p-6 print:break-after-page print:border-0 print:p-0">
            <header className="flex items-start justify-between gap-4 border-b pb-3">
              <div><p className="text-xs uppercase text-muted-foreground">{COMPANY.name}</p><h2 className="text-lg font-semibold">Lý lịch trích ngang – {s.fullName}</h2></div>
              <span className="font-mono text-sm">{s.code}</span>
            </header>
            {visible("personal") && <Group label="Thông tin cá nhân">
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-muted-foreground">Giới tính: </dt><dd className="inline">{s.genderLabel}</dd></div>
                <div><dt className="inline text-muted-foreground">Ngày sinh: </dt><dd className="inline">{formatDate(s.dob)}</dd></div>
                <div><dt className="inline text-muted-foreground">Quê quán: </dt><dd className="inline">{s.hometown}</dd></div>
                <div><dt className="inline text-muted-foreground">Chức danh: </dt><dd className="inline">{s.jobTitle}</dd></div>
                {showId && <div><dt className="inline text-muted-foreground">Số CCCD: </dt><dd className="inline font-mono">{s.idNumber}</dd></div>}
              </dl>
            </Group>}
            {visible("qualifications") && <Group label="Trình độ, bằng cấp, chứng chỉ">
              <p className="text-sm">Học vấn: {s.educationLabel}{s.professionalLevel ? ` · Chuyên môn: ${s.professionalLevel}` : ""}</p>
              {s.qualifications.length ? <ul className="list-disc pl-5 text-sm">{s.qualifications.map((q, i) => <li key={i}>{q.name}{q.docNo ? ` – số ${q.docNo}` : ""}, {q.issuer}, cấp {formatDate(q.issueDate)}{q.expiryDate ? `, hết hạn ${formatDate(q.expiryDate)}` : ""}</li>)}</ul> : none}
            </Group>}
            {visible("training") && <Group label="Các khóa đào tạo đã tham gia">
              {s.training.length ? <ul className="list-disc pl-5 text-sm">{s.training.map((t, i) => <li key={i}>{t.courseName} – hoàn thành {formatDate(t.completedAt)}{t.score !== null ? `, điểm ${t.score}` : ""} ({t.passed ? "Đạt" : "Chưa đạt"})</li>)}</ul> : none}
            </Group>}
            {visible("tenure") && <Group label="Thâm niên"><p className="text-sm">{s.tenure} (vào làm {formatDate(s.hireDate)})</p></Group>}
            {visible("sites") && <Group label="Các mục tiêu đã làm">
              {s.sites.length ? <ul className="list-disc pl-5 text-sm">{s.sites.map((x, i) => <li key={i}>{formatDate(x.from)} – {x.to ? formatDate(x.to) : "nay"}: {x.siteName} ({x.customerName}), {x.address} – {x.role}</li>)}</ul> : none}
            </Group>}
            {visible("rewards") && <Group label="Khen thưởng">
              {s.rewards.length ? <ul className="list-disc pl-5 text-sm">{s.rewards.map((r, i) => <li key={i}>{formatDate(r.date)} – {r.title}: {r.description}{r.decisionNo ? ` (QĐ ${r.decisionNo})` : ""}</li>)}</ul> : none}
            </Group>}
            {visible("disciplines") && <Group label="Kỷ luật">
              {s.disciplines.length ? <ul className="list-disc pl-5 text-sm">{s.disciplines.map((r, i) => <li key={i}>{formatDate(r.date)} – {r.title}: {r.description}{r.decisionNo ? ` (QĐ ${r.decisionNo})` : ""}</li>)}</ul> : none}
            </Group>}
            <Group label="Xác nhận của Công ty"><p className="text-sm">Người lập: {preparedBy} · Ngày lập: {formatDate(today)}</p></Group>
          </article>
        ))}
      </div>
    </div>
  );
}
```

`apps/web/src/app/(admin)/nhan-su/ly-lich/page.tsx`:
```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listEmployeeRows } from "@/lib/data/employees";
import { guardPage } from "@/lib/data/page-guard";
import { buildProfileSheets, exportTargets } from "@/lib/data/profiles";
import { can } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import { EmployeeTable } from "../employee-table";
import { ProfilePreview } from "./profile-preview";

export const metadata = { title: "Xuất lý lịch" };

export default async function ProfileExportPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids } = await searchParams;
  const ctx = await getCtx("profile.export");
  const list = (ids ?? "").split(",").filter(Boolean);
  if (list.length === 0) {
    return (
      <>
        <PageHeader title="Xuất lý lịch" description="Chọn nhân viên trong bảng rồi bấm Xuất lý lịch." />
        <EmployeeTable rows={listEmployeeRows(ctx)} canExport canWrite={can(ctx.user, "employee.write")} />
      </>
    );
  }
  const sheets = guardPage(() => buildProfileSheets(ctx, list));
  return (
    <>
      <div className="no-print"><PageHeader title={`Xuất lý lịch (${sheets.length} người)`} description="Xem trước phiếu, chọn khách hàng nhận và nhóm thông tin, rồi ghi nhận và in." /></div>
      <ProfilePreview sheets={sheets} targets={exportTargets(ctx)} preparedBy={ctx.user.displayName} today={toVnDate(ctx.now)} />
    </>
  );
}
```
Thêm vào `globals.css` (khối `@media print` đã có ở 1a) để bỏ shell khi in:
```css
@media print {
  [data-slot="sidebar"], header.sticky, [data-sonner-toaster] { display: none !important; }
  main#noi-dung { padding: 0 !important; max-width: none !important; }
}
```

- [ ] **Step 7: Chạy unit + E2E → PASS.** `corepack pnpm test tests/unit/profiles.test.ts && corepack pnpm e2e --project=desktop tests/e2e/profile-export.spec.ts`

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(ly-lich): xem trước phiếu lý lịch 7 nhóm, ẩn/hiện nhóm, ghi nhận lịch sử xuất và in

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Sổ quản lý lao động (NĐ 145/2020 Điều 3) và bộ lọc qua URL

**Files:**
- Create: `apps/web/src/lib/data/labor-book.ts`
- Create: `apps/web/src/components/patterns/url-filters.tsx`
- Create: `apps/web/src/app/(admin)/nhan-su/so-quan-ly-lao-dong/page.tsx`, `apps/web/src/app/api/xuat/so-quan-ly-lao-dong/route.ts`
- Test: `apps/web/tests/unit/labor-book.test.ts`, `apps/web/tests/e2e/labor-book.spec.ts`

**Interfaces:**
- Consumes: `inScope`, `requirePerm`, `recordAudit`, `maskIdNumber`, `EDUCATION_LABEL`, `getCtx`, `formatDate`.
- Produces:
  - `LABOR_BOOK_COLUMNS: readonly string[]` – đúng 15 cột theo thứ tự Điều 3 (bảng [VN-5] trong `docs/ui-ux/ia-research.md`).
  - `laborBookRows(ctx: Ctx, filter: { branchId: ID | null }): { employeeId: ID; cells: string[] }[]` (mỗi `cells` dài 15); `laborBookBranchOptions(ctx): { value: ID; label: string }[]`; `toCsv(header: readonly string[], rows: string[][]): string` (UTF-8 BOM, phân tách `,`, bọc `"` khi cần).
  - `UrlSelect({ param, label, value, options, allLabel? })`, `UrlDate({ param, label, value })` – đổi tham số URL bằng `router.replace`, giữ các tham số khác, xóa `o`.
  - Route `GET /api/xuat/so-quan-ly-lao-dong?cn=<branchId>` → tệp `so-quan-ly-lao-dong-<mã CN|TAT-CA>-<yyyy-MM-dd>.csv`.

- [ ] **Step 1: Viết unit test (fail)**

`apps/web/tests/unit/labor-book.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { LABOR_BOOK_COLUMNS, laborBookRows, toCsv } from "@/lib/data/labor-book";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("sổ quản lý lao động", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("đúng 15 cột", () => expect(LABOR_BOOK_COLUMNS).toHaveLength(15));
  it("lọc chi nhánh HN: mỗi nhân viên HN một dòng (kể cả đã nghỉ), mỗi dòng 15 ô", () => {
    const rows = laborBookRows(ctxFor(IDS.users.hr), { branchId: IDS.branches.hn });
    expect(rows).toHaveLength(getDb().employees.filter((e) => e.branchId === IDS.branches.hn).length);
    for (const r of rows) expect(r.cells).toHaveLength(15);
  });
  it("cột chấm dứt HĐLĐ ghi ngày và lý do", () => {
    const nv34 = getDb().employees.find((e) => e.code === "NV0034")!;
    const row = laborBookRows(ctxFor(IDS.users.hr), { branchId: nv34.branchId }).find((r) => r.employeeId === nv34.id)!;
    expect(row.cells[14]).toBe("31/10/2026 – Nghỉ việc theo nguyện vọng");
  });
  it("quản lý HN không xem được chi nhánh HCM; CCCD bị che", () => {
    expect(() => laborBookRows(ctxFor(IDS.users.managerHn), { branchId: IDS.branches.hcm })).toThrow(ForbiddenError);
    const row = laborBookRows(ctxFor(IDS.users.managerHn), { branchId: null })[0]!;
    expect(row.cells[0]).toMatch(/CCCD 999•+\d{3}/);
  });
  it("CSV có BOM, bọc ngoặc kép khi có dấu phẩy/ngoặc kép/xuống dòng", () => {
    const csv = toCsv(["A", "B"], [["x, y", 'nói "a"'], ["dòng\n2", "z"]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toBe('﻿A,B\r\n"x, y","nói ""a"""\r\n"dòng\n2",z\r\n');
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `labor-book.ts`**

`apps/web/src/lib/data/labor-book.ts`:
```ts
import { EDUCATION_LABEL } from "@/lib/domain/employee";
import { maskIdNumber } from "@/lib/domain/employee-schema";
import { formatDate } from "@/lib/domain/format";
import { can, inScope } from "@/lib/domain/permissions";
import type { ID } from "@/lib/domain/types";
import { ForbiddenError } from "./errors";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";

/** NĐ 145/2020/NĐ-CP Điều 3 – thứ tự nội dung sổ quản lý lao động ([VN-5], mức xác minh [S], pháp chế cần xác nhận) */
export const LABOR_BOOK_COLUMNS = [
  "Họ tên, giới tính, ngày sinh, quốc tịch, nơi cư trú, số CCCD",
  "Trình độ chuyên môn kỹ thuật",
  "Bậc trình độ kỹ năng nghề",
  "Vị trí việc làm",
  "Loại hợp đồng lao động",
  "Thời điểm bắt đầu làm việc",
  "Tham gia BHXH, BHTN",
  "Tiền lương",
  "Nâng bậc, nâng lương",
  "Số ngày nghỉ trong năm",
  "Số giờ làm thêm",
  "Học tập, đào tạo, bồi dưỡng",
  "Kỷ luật, trách nhiệm vật chất",
  "Tai nạn lao động, bệnh nghề nghiệp",
  "Chấm dứt hợp đồng lao động",
] as const;

const LABOR_TYPE = { indefinite: "HĐLĐ không xác định thời hạn", definite: "HĐLĐ xác định thời hạn", probation: "Thử việc" } as const;
const NO_DATA = "—";

export function laborBookBranchOptions(ctx: Ctx): { value: ID; label: string }[] {
  return ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
}

export function laborBookRows(ctx: Ctx, filter: { branchId: ID | null }): { employeeId: ID; cells: string[] }[] {
  requirePerm(ctx, "labor_book.read");
  const { db } = ctx;
  if (filter.branchId && !laborBookBranchOptions(ctx).some((b) => b.value === filter.branchId)) throw new ForbiddenError();
  const sensitive = can(ctx.user, "employee.read_sensitive");
  // Sổ lao động là sổ của đơn vị: lấy theo chi nhánh của hồ sơ (kể cả người đã nghỉ, không còn điều động), giới hạn bởi phạm vi tài khoản
  const allowed = new Set(laborBookBranchOptions(ctx).map((b) => b.value));
  return db.employees
    .filter((e) => allowed.has(e.branchId) && (!filter.branchId || e.branchId === filter.branchId))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((e) => {
      const cert = db.qualifications.find((q) => q.employeeId === e.id && q.qualType === "security_guard_cert");
      const contract = db.laborContracts.filter((c) => c.employeeId === e.id).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      const courses = db.courseResults.filter((c) => c.employeeId === e.id && c.completedAt);
      const disciplines = db.conduct.filter((c) => c.employeeId === e.id && c.kind === "discipline");
      return {
        employeeId: e.id,
        cells: [
          `${e.fullName}; ${e.gender === "male" ? "Nam" : "Nữ"}; ${formatDate(e.dob)}; ${e.nationality}; ${e.currentAddress}; CCCD ${sensitive ? e.idNumber : maskIdNumber(e.idNumber)}`,
          `${EDUCATION_LABEL[e.educationLevel]}${e.professionalLevel ? `, ${e.professionalLevel}` : ""}`,
          cert ? `Chứng chỉ NVBV ${cert.docNo ?? ""}${cert.expiryDate ? ` (hết hạn ${formatDate(cert.expiryDate)})` : ""}`.trim() : NO_DATA,
          e.jobTitle,
          contract ? `${LABOR_TYPE[contract.laborType]} số ${contract.contractNo}` : NO_DATA,
          formatDate(e.hireDate),
          e.socialInsuranceNo ? `Có – mã số ${e.socialInsuranceNo}` : "Chưa tham gia",
          NO_DATA, NO_DATA, NO_DATA, NO_DATA,
          courses.length ? courses.map((c) => `${c.courseName} (${formatDate(c.completedAt!)})`).join("; ") : NO_DATA,
          disciplines.length ? disciplines.map((d) => `${d.title} (${formatDate(d.eventDate)}${d.decisionNo ? `, QĐ ${d.decisionNo}` : ""})`).join("; ") : "Không",
          NO_DATA,
          e.terminationDate ? `${formatDate(e.terminationDate)} – ${e.terminationReason ?? ""}`.trim() : NO_DATA,
        ],
      };
    });
}

export function toCsv(header: readonly string[], rows: string[][]): string {
  const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  return `﻿${[header as string[], ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
```
Ghi chú: sổ lọc theo `ctx.user.scope` (quyền của tài khoản) và tham số `cn`, không theo bộ chọn phạm vi trên topbar, vì sổ là của cả chi nhánh. Chỉ huy (phạm vi mục tiêu) không có quyền `labor_book.read`.

- [ ] **Step 4: Chạy unit test → PASS.**

- [ ] **Step 5: Bộ lọc URL, route xuất, trang**

`apps/web/src/components/patterns/url-filters.tsx`:
```tsx
"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectClass } from "./schema-form";

function useSetParam() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (param: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(param, value); else next.delete(param);
    next.delete("o");
    router.replace(`${pathname}?${next.toString()}`);
  };
}

export function UrlSelect({ param, label, value, options, allLabel }: { param: string; label: string; value: string; options: { value: string; label: string }[]; allLabel?: string }) {
  const set = useSetParam();
  const id = `loc-${param}`;
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <select id={id} className={`${selectClass} h-8 min-w-[12rem]`} value={value} onChange={(e) => set(param, e.target.value)}>
        {allLabel !== undefined && <option value="">{allLabel}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function UrlDate({ param, label, value }: { param: string; label: string; value: string }) {
  const set = useSetParam();
  const id = `loc-${param}`;
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Input id={id} type="date" className="h-8 w-[10.5rem]" value={value} onChange={(e) => e.target.value && set(param, e.target.value)} />
    </div>
  );
}
```

`apps/web/src/app/api/xuat/so-quan-ly-lao-dong/route.ts`:
```ts
import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/data/audit";
import { getCtx } from "@/lib/data/context";
import { ForbiddenError } from "@/lib/data/errors";
import { LABOR_BOOK_COLUMNS, laborBookRows, toCsv } from "@/lib/data/labor-book";
import { toVnDate } from "@/lib/domain/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await getCtx("labor_book.read");
  const branchId = new URL(req.url).searchParams.get("cn") || null;
  try {
    const rows = laborBookRows(ctx, { branchId });
    const code = branchId ? ctx.db.branches.find((b) => b.id === branchId)!.code : "TAT-CA";
    recordAudit(ctx.db, { userId: ctx.user.id, action: "labor_book.export", entityType: "report", entityId: "so-quan-ly-lao-dong", summary: `Xuất sổ quản lý lao động (${code}, ${rows.length} dòng)`, before: null, after: { branchId } });
    const csv = toCsv(["STT", ...LABOR_BOOK_COLUMNS], rows.map((r, i) => [String(i + 1), ...r.cells]));
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="so-quan-ly-lao-dong-${code}-${toVnDate(ctx.now)}.csv"` } });
  } catch (e) {
    if (e instanceof ForbiddenError) return new NextResponse("Không có quyền", { status: 403 });
    throw e;
  }
}
```

`apps/web/src/app/(admin)/nhan-su/so-quan-ly-lao-dong/page.tsx`:
```tsx
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/patterns/page-header";
import { UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { LABOR_BOOK_COLUMNS, laborBookBranchOptions, laborBookRows } from "@/lib/data/labor-book";
import { guardPage } from "@/lib/data/page-guard";

export const metadata = { title: "Sổ quản lý lao động" };

export default async function LaborBookPage({ searchParams }: { searchParams: Promise<{ cn?: string }> }) {
  const { cn = "" } = await searchParams;
  const ctx = await getCtx("labor_book.read");
  const rows = guardPage(() => laborBookRows(ctx, { branchId: cn || null }));
  const options = laborBookBranchOptions(ctx);
  return (
    <>
      <PageHeader title="Sổ quản lý lao động" description="Theo Nghị định 145/2020/NĐ-CP Điều 3. Dữ liệu lấy từ hồ sơ nhân sự, không nhập riêng."
        actions={<Button asChild variant="outline"><a href={`/api/xuat/so-quan-ly-lao-dong${cn ? `?cn=${cn}` : ""}`} download><Download aria-hidden className="size-4" />Xuất Excel (CSV)</a></Button>} />
      <div className="flex flex-wrap items-end gap-3">
        <UrlSelect param="cn" label="Chi nhánh" value={cn} options={options} allLabel={options.length > 1 ? "Tất cả chi nhánh trong phạm vi" : undefined} />
        <p className="text-sm text-muted-foreground">{rows.length} người lao động</p>
      </div>
      <p className="text-xs text-muted-foreground">Cột Tiền lương, Nâng bậc nâng lương, Số ngày nghỉ, Số giờ làm thêm có dữ liệu khi triển khai module Ca, công, lương (đợt 3). Cột Tai nạn lao động chưa có nguồn dữ liệu.</p>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table className="text-xs">
          <TableCaption className="sr-only">Sổ quản lý lao động</TableCaption>
          <TableHeader><TableRow><TableHead>STT</TableHead>{LABOR_BOOK_COLUMNS.map((c) => <TableHead key={c} className="min-w-[10rem] align-bottom whitespace-normal">{c}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.employeeId}><TableCell className="tabular">{i + 1}</TableCell>{r.cells.map((c, j) => <TableCell key={j} className="align-top whitespace-normal">{c}</TableCell>)}</TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
```

- [ ] **Step 6: Viết E2E và chạy**

`apps/web/tests/e2e/labor-book.spec.ts`:
```ts
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { LABOR_BOOK_COLUMNS } from "@/lib/data/labor-book";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("lọc chi nhánh HN → đủ 15 cột đúng thứ tự, số dòng = số NV của chi nhánh, xuất CSV", async ({ page }) => {
  const expected = seedNow().employees.filter((e) => e.branchId === IDS.branches.hn).length;
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/so-quan-ly-lao-dong");
  await page.getByLabel("Chi nhánh").selectOption(IDS.branches.hn);
  await expect(page).toHaveURL(/cn=b-hn/);
  await expect(page.getByRole("columnheader")).toHaveText(["STT", ...LABOR_BOOK_COLUMNS]);
  await expect(page.getByRole("row")).toHaveCount(expected + 1);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Xuất Excel (CSV)" }).click()]);
  expect(download.suggestedFilename()).toBe("so-quan-ly-lao-dong-HN-2026-12-10.csv");
  const text = await readFile((await download.path())!, "utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.split("\r\n")[0]).toContain(LABOR_BOOK_COLUMNS[0]);
  expect(text.trim().split("\r\n")).toHaveLength(expected + 1);
});

test("chỉ huy không có quyền xem sổ", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/nhan-su/so-quan-ly-lao-dong");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```
Ghi chú: cột 1 của CSV có dấu phẩy nên được bọc ngoặc kép – `toContain` vẫn đúng. Nếu một ô có xuống dòng (không có trong seed) thì `split("\r\n")` vẫn đúng vì xuống dòng trong ô là `\n`.

Run: `corepack pnpm e2e --project=desktop tests/e2e/labor-book.spec.ts` → PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(nhan-su): sổ quản lý lao động 15 cột theo NĐ 145/2020, lọc chi nhánh, xuất CSV có audit

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Nghiệp vụ tuần tra và mục tiêu (thuần): lưới, ô, ngoại lệ, cấu hình điểm/lịch

**Files:**
- Create: `apps/web/src/lib/domain/patrol-schema.ts`, `apps/web/src/lib/data/patrol.ts`, `apps/web/src/lib/data/sites.ts`
- Modify: `apps/web/src/lib/domain/form-schemas.ts` (thêm khóa `patrolPoint`)
- Test: `apps/web/tests/unit/patrol-data.test.ts`, `apps/web/tests/unit/sites-data.test.ts`

**Interfaces:**
- Consumes: `computeSlotStatus`, `generateSlots`, `summarizeStatuses`, `SLOT_STATUS_ORDER`, `StatusSummary` (1a Task 4); `ensureSlotsFor`, `nextId` (1a Task 6); `sitesInScope`, `siteTarget` (1a Task 7); `assertSiteInScope`, `requirePerm` (Task 1); `formatTime`, `toVnDate`, `addDays`, `toIsoVn`.
- Produces:
  - `patrol-schema.ts`: `patrolPointSchema` (`name`, `instruction`); `patrolScheduleSchema` (thứ tự trường đúng spec 6.4: `patrolPointId`, `daysOfWeek`, `windowStart`, `windowEnd`, `intervalMinutes`, `graceMinutes`, `minPhotos`, `checklistTemplateId`, `effectiveFrom`, `effectiveTo`); `windowMinutes(start: string, end: string): number`.
  - `patrol.ts`:
    ```ts
    export interface BoardCell { slotId: ID; status: SlotStatus; opensAt: ISODateTime; dueAt: ISODateTime }
    export interface BoardRow { point: PatrolPoint; cells: (BoardCell | null)[] }
    export interface SiteBoard { site: Site; date: ISODate; columns: string[]; rows: BoardRow[]; summary: StatusSummary }
    export interface BoardException { slotId: ID; siteId: ID; siteName: string; pointName: string; window: string; status: SlotStatus; dueAt: ISODateTime }
    export interface PatrolBoard { date: ISODate; boards: SiteBoard[]; summary: StatusSummary; exceptions: BoardException[] }
    export interface SlotDetail {
      slot: PatrolSlot; status: SlotStatus; site: Site; point: PatrolPoint; minPhotos: number;
      checklist: { content: string; required: boolean; result: "safe" | "unsafe" | null }[];
      submission: { capturedAt: ISODateTime; receivedAt: ISODateTime | null; employeeName: string; employeeCode: string; photos: string[]; note: string | null; nearDuplicate: boolean; driftMinutes: number | null } | null;
      incident: Incident | null;
    }
    export function submissionIndex(db: Db): Map<ID, PatrolSubmission>;
    export function buildSiteBoard(db: Db, siteId: ID, date: ISODate, now: Date, subs?: Map<ID, PatrolSubmission>): SiteBoard; // không kiểm quyền – dùng cho trang KH (1c)
    export function boardExceptions(boards: SiteBoard[], limit?: number): BoardException[];
    export function patrolBoard(ctx: Ctx, filter: { date: ISODate; projectId?: ID; siteId?: ID }): PatrolBoard;
    export function getSlotDetail(ctx: Ctx, slotId: ID): SlotDetail;
    export function projectOptions(ctx: Ctx): { value: ID; label: string }[];
    ```
  - `sites.ts`:
    ```ts
    export interface SiteRow { id: ID; code: string; name: string; customerName: string; projectName: string; branchId: ID; branchName: string; commanderName: string | null; pointCount: number; compliance7d: number | null; status: Site["status"] }
    export interface SiteDetail {
      site: Site; customer: Customer; project: Project; branch: Branch; commanderName: string | null; contacts: CustomerContact[];
      points: PatrolPoint[]; schedules: (PatrolSchedule & { pointName: string; checklistName: string })[]; checklists: ChecklistTemplate[];
      staff: { employeeId: ID; name: string; code: string; role: "Bảo vệ" | "Chỉ huy"; since: ISODate }[];
      reports: DailyReport[]; compliance7d: number | null; activity: AuditEntry[]; userNames: Record<ID, string>; can: { configure: boolean };
    }
    export function compliance7d(db: Db, siteId: ID, now: Date): number | null;
    export function listSiteRows(ctx: Ctx): SiteRow[];
    export function getSiteDetail(ctx: Ctx, id: ID): SiteDetail;
    export function addPatrolPoint(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID; code: string }>;
    export function addPatrolSchedule(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID }>;
    ```

- [ ] **Step 1: Viết unit test (fail)**

`apps/web/tests/unit/patrol-data.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { buildSiteBoard, getSlotDetail, patrolBoard } from "@/lib/data/patrol";
import { SLOT_STATUS_ORDER } from "@/lib/domain/patrol";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const TODAY = "2026-12-10";

describe("lưới tuần tra", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("admin thấy 5 mục tiêu; mỗi điểm 16 ô (8 ca ngày + 8 ca đêm); tổng khớp", () => {
    const b = patrolBoard(ctxFor(IDS.users.admin), { date: TODAY });
    expect(b.boards).toHaveLength(5);
    for (const sb of b.boards) for (const r of sb.rows) expect(r.cells.filter(Boolean)).toHaveLength(16);
    expect(b.summary.total).toBe(b.boards.reduce((n, sb) => n + sb.summary.total, 0));
  });
  it("cột theo giờ mở ô: 06:00 đầu tiên, 22:00 trước 00:00", () => {
    const sb = buildSiteBoard(getDb(), IDS.sites.s1, TODAY, new Date(DEMO_NOW));
    expect(sb.columns[0]).toBe("06:00");
    expect(sb.columns.indexOf("22:00")).toBeLessThan(sb.columns.indexOf("00:00"));
    expect(sb.columns).toHaveLength(16);
  });
  it("chỉ huy chỉ có s-01; xin s-04 bị từ chối", () => {
    const ctx = ctxFor(IDS.users.commanderS1);
    expect(patrolBoard(ctx, { date: TODAY }).boards.map((x) => x.site.id)).toEqual([IDS.sites.s1]);
    expect(() => patrolBoard(ctx, { date: TODAY, siteId: IDS.sites.s4 })).toThrow(ForbiddenError);
  });
  it("lọc dự án p-01 chỉ còn s-01, s-02", () => {
    expect(patrolBoard(ctxFor(IDS.users.admin), { date: TODAY, projectId: IDS.projects.p1 }).boards.map((x) => x.site.id)).toEqual([IDS.sites.s1, IDS.sites.s2]);
  });
  it("ngoại lệ chỉ gồm bỏ sót/không an toàn/trễ, xếp theo mức ưu tiên", () => {
    const ex = patrolBoard(ctxFor(IDS.users.admin), { date: "2026-12-09" }).exceptions;
    expect(ex.length).toBeGreaterThan(0);
    const ranks = ex.map((e) => SLOT_STATUS_ORDER.indexOf(e.status));
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    expect(new Set(ex.map((e) => e.status)).has("on_time")).toBe(false);
  });
  it("chi tiết ô đã nộp có ảnh, người chụp, chênh giờ thiết bị/server", () => {
    const sub = getDb().submissions[0]!;
    const d = getSlotDetail(ctxFor(IDS.users.admin), sub.slotId);
    expect(d.submission!.photos.length).toBeGreaterThan(0);
    expect(d.submission!.employeeName).toBeTruthy();
    expect(typeof d.submission!.driftMinutes).toBe("number");
    expect(d.checklist).toHaveLength(4);
  });
});
```

`apps/web/tests/unit/sites-data.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { buildSiteBoard } from "@/lib/data/patrol";
import { addPatrolPoint, addPatrolSchedule, getSiteDetail, listSiteRows } from "@/lib/data/sites";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { ensureSlotsFor, getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const schedule = (patrolPointId: string) => ({
  patrolPointId, daysOfWeek: ["0", "1", "2", "3", "4", "5", "6"], windowStart: "22:00", windowEnd: "06:00",
  intervalMinutes: "60", graceMinutes: "10", minPhotos: "1", checklistTemplateId: "ck-01", effectiveFrom: "2026-12-11", effectiveTo: "",
});

describe("mục tiêu", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("quản lý HN thấy 3 mục tiêu HN", () => {
    expect(listSiteRows(ctxFor(IDS.users.managerHn)).map((r) => r.code)).toEqual(["S01", "S02", "S03"]);
  });
  it("thêm điểm: mã tự sinh S01-P5, ghi audit trên mục tiêu", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const res = addPatrolPoint(ctx, IDS.sites.s1, { name: "Cổng phụ", instruction: "Kiểm tra khóa cổng phụ" });
    expect(res).toMatchObject({ ok: true, data: { code: "S01-P5" } });
    expect(getSiteDetail(ctx, IDS.sites.s1).activity[0]!.summary).toBe("Thêm điểm tuần tra S01-P5 – Cổng phụ");
  });
  it("chỉ huy không cấu hình được; quản lý HN không cấu hình được mục tiêu HCM", () => {
    expect(() => addPatrolPoint(ctxFor(IDS.users.commanderS1), IDS.sites.s1, { name: "X", instruction: "Y" })).toThrow(ForbiddenError);
    expect(() => addPatrolPoint(ctxFor(IDS.users.managerHn), IDS.sites.s4, { name: "X", instruction: "Y" })).toThrow(ForbiddenError);
  });
  it("lịch đêm 22:00–06:00 mỗi 60 phút → ngày mai điểm mới có 8 ô (kể cả khi ô ngày mai đã sinh trước)", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    ensureSlotsFor("2026-12-11");
    const p = addPatrolPoint(ctx, IDS.sites.s1, { name: "Cổng phụ", instruction: "Kiểm tra khóa cổng phụ" });
    if (!p.ok) throw new Error(p.error);
    expect(addPatrolSchedule(ctx, IDS.sites.s1, schedule(p.data.id)).ok).toBe(true);
    const row = buildSiteBoard(getDb(), IDS.sites.s1, "2026-12-11", new Date(DEMO_NOW)).rows.find((r) => r.point.id === p.data.id)!;
    expect(row.cells.filter(Boolean)).toHaveLength(8);
    expect(buildSiteBoard(getDb(), IDS.sites.s1, "2026-12-10", new Date(DEMO_NOW)).rows.find((r) => r.point.id === p.data.id)!.cells.filter(Boolean)).toHaveLength(0);
  });
  it("lịch sai: chu kỳ ngoài khoảng, giờ bắt đầu = kết thúc, không chọn ngày", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const pt = getDb().patrolPoints.find((x) => x.siteId === IDS.sites.s1)!.id;
    const r1 = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), intervalMinutes: "5" });
    const r2 = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), windowEnd: "22:00" });
    const r3 = addPatrolSchedule(ctx, IDS.sites.s1, { ...schedule(pt), daysOfWeek: [] });
    expect(!r1.ok && r1.fieldErrors?.intervalMinutes).toBe("Chu kỳ từ 15 đến 240 phút");
    expect(!r2.ok && r2.fieldErrors?.windowEnd).toBe("Giờ kết thúc phải khác giờ bắt đầu");
    expect(!r3.ok && r3.fieldErrors?.daysOfWeek).toBe("Chọn ít nhất một ngày");
  });
  it("điểm tuần tra phải thuộc mục tiêu", () => {
    const other = getDb().patrolPoints.find((x) => x.siteId === IDS.sites.s2)!.id;
    const r = addPatrolSchedule(ctxFor(IDS.users.managerHn), IDS.sites.s1, schedule(other));
    expect(!r.ok && r.fieldErrors?.patrolPointId).toBe("Điểm tuần tra không thuộc mục tiêu này");
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `patrol-schema.ts`**

`apps/web/src/lib/domain/patrol-schema.ts`:
```ts
import { z } from "zod";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export function windowMinutes(start: string, end: string): number {
  const d = (toMin(end) - toMin(start) + 1440) % 1440;
  return d === 0 ? 1440 : d;
}

export const patrolPointSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên điểm tuần tra").max(80, "Tên tối đa 80 ký tự"),
  instruction: z.string().trim().min(1, "Nhập hướng dẫn tại điểm").max(300, "Hướng dẫn tối đa 300 ký tự"),
});

const intIn = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);

export const patrolScheduleSchema = z
  .object({
    patrolPointId: z.string().min(1, "Chọn điểm tuần tra"),
    daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Chọn ít nhất một ngày"),
    windowStart: z.string().regex(HHMM, "Giờ bắt đầu dạng HH:mm"),
    windowEnd: z.string().regex(HHMM, "Giờ kết thúc dạng HH:mm"),
    intervalMinutes: intIn(15, 240, "Chu kỳ từ 15 đến 240 phút"),
    graceMinutes: intIn(0, 60, "Ân hạn từ 0 đến 60 phút"),
    minPhotos: intIn(1, 2, "Số ảnh tối thiểu là 1 hoặc 2"),
    checklistTemplateId: z.string().min(1, "Chọn checklist"),
    effectiveFrom: z.string().regex(DATE_RE, "Chọn ngày bắt đầu hiệu lực"),
    effectiveTo: z.string().refine((v) => v === "" || DATE_RE.test(v), "Ngày không hợp lệ").transform((v) => v || null),
  })
  .superRefine((v, ctx) => {
    if (v.windowStart === v.windowEnd) ctx.addIssue({ code: "custom", path: ["windowEnd"], message: "Giờ kết thúc phải khác giờ bắt đầu" });
    else if (v.intervalMinutes > windowMinutes(v.windowStart, v.windowEnd)) ctx.addIssue({ code: "custom", path: ["intervalMinutes"], message: "Chu kỳ dài hơn cửa sổ giờ" });
    if (v.effectiveTo && v.effectiveTo < v.effectiveFrom) ctx.addIssue({ code: "custom", path: ["effectiveTo"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
  });
```
Thêm vào `form-schemas.ts`: `import { patrolPointSchema } from "./patrol-schema";` và khóa `patrolPoint: patrolPointSchema`.

- [ ] **Step 4: Cài đặt `patrol.ts`**

`apps/web/src/lib/data/patrol.ts`:
```ts
import { formatTime } from "@/lib/domain/format";
import { computeSlotStatus, SLOT_STATUS_ORDER, summarizeStatuses, type StatusSummary } from "@/lib/domain/patrol";
import type { ID, ISODate, ISODateTime, Incident, PatrolPoint, PatrolSlot, PatrolSubmission, Site, SlotStatus } from "@/lib/domain/types";
import { ensureSlotsFor, type Db } from "@/lib/mock/store";
import { NotFoundError } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";

export interface BoardCell { slotId: ID; status: SlotStatus; opensAt: ISODateTime; dueAt: ISODateTime }
export interface BoardRow { point: PatrolPoint; cells: (BoardCell | null)[] }
export interface SiteBoard { site: Site; date: ISODate; columns: string[]; rows: BoardRow[]; summary: StatusSummary }
export interface BoardException { slotId: ID; siteId: ID; siteName: string; pointName: string; window: string; status: SlotStatus; dueAt: ISODateTime }
export interface PatrolBoard { date: ISODate; boards: SiteBoard[]; summary: StatusSummary; exceptions: BoardException[] }
export interface SlotDetail {
  slot: PatrolSlot; status: SlotStatus; site: Site; point: PatrolPoint; minPhotos: number;
  checklist: { content: string; required: boolean; result: "safe" | "unsafe" | null }[];
  submission: { capturedAt: ISODateTime; receivedAt: ISODateTime | null; employeeName: string; employeeCode: string; photos: string[]; note: string | null; nearDuplicate: boolean; driftMinutes: number | null } | null;
  incident: Incident | null;
}

export function submissionIndex(db: Db): Map<ID, PatrolSubmission> {
  const m = new Map<ID, PatrolSubmission>();
  for (const s of db.submissions) m.set(s.slotId, s);
  return m;
}

export function buildSiteBoard(db: Db, siteId: ID, date: ISODate, now: Date, subs: Map<ID, PatrolSubmission> = submissionIndex(db)): SiteBoard {
  ensureSlotsFor(date);
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) throw new NotFoundError("Không tìm thấy mục tiêu.");
  const slots = db.slots.filter((s) => s.siteId === siteId && s.slotDate === date).sort((a, b) => a.opensAt.localeCompare(b.opensAt));
  const columns = [...new Set(slots.map((s) => formatTime(s.opensAt)))];
  const rows: BoardRow[] = db.patrolPoints.filter((p) => p.siteId === siteId && p.active).map((point) => ({
    point,
    cells: columns.map((col) => {
      const slot = slots.find((s) => s.patrolPointId === point.id && formatTime(s.opensAt) === col);
      return slot ? { slotId: slot.id, status: computeSlotStatus(slot, subs.get(slot.id), now), opensAt: slot.opensAt, dueAt: slot.dueAt } : null;
    }),
  }));
  return { site, date, columns, rows, summary: summarizeStatuses(rows.flatMap((r) => r.cells).filter((c): c is BoardCell => c !== null).map((c) => c.status)) };
}

const EXCEPTION_STATUSES: SlotStatus[] = ["missed", "unsafe", "late"];

export function boardExceptions(boards: SiteBoard[], limit = 20): BoardException[] {
  return boards
    .flatMap((b) => b.rows.flatMap((r) => r.cells.filter((c): c is BoardCell => c !== null && EXCEPTION_STATUSES.includes(c.status)).map((c) => ({
      slotId: c.slotId, siteId: b.site.id, siteName: b.site.name, pointName: r.point.name,
      window: `${formatTime(c.opensAt)}–${formatTime(c.dueAt)}`, status: c.status, dueAt: c.dueAt,
    }))))
    .sort((a, b) => SLOT_STATUS_ORDER.indexOf(a.status) - SLOT_STATUS_ORDER.indexOf(b.status) || b.dueAt.localeCompare(a.dueAt))
    .slice(0, limit);
}

export function projectOptions(ctx: Ctx): { value: ID; label: string }[] {
  const siteIds = new Set(sitesInScope(ctx.db, ctx.scope).map((s) => s.id));
  return ctx.db.projects.filter((p) => ctx.db.projectSites.some((ps) => ps.projectId === p.id && siteIds.has(ps.siteId))).map((p) => ({ value: p.id, label: p.name }));
}

export function patrolBoard(ctx: Ctx, filter: { date: ISODate; projectId?: ID; siteId?: ID }): PatrolBoard {
  requirePerm(ctx, "patrol.read");
  const { db } = ctx;
  let sites = filter.siteId ? [assertSiteInScope(ctx, filter.siteId)] : sitesInScope(db, ctx.scope);
  if (filter.projectId) sites = sites.filter((s) => db.projectSites.some((ps) => ps.projectId === filter.projectId && ps.siteId === s.id));
  const subs = submissionIndex(db);
  const boards = sites.map((s) => buildSiteBoard(db, s.id, filter.date, ctx.now, subs));
  return {
    date: filter.date, boards,
    summary: summarizeStatuses(boards.flatMap((b) => b.rows.flatMap((r) => r.cells)).filter((c): c is BoardCell => c !== null).map((c) => c.status)),
    exceptions: boardExceptions(boards),
  };
}

export function getSlotDetail(ctx: Ctx, slotId: ID): SlotDetail {
  requirePerm(ctx, "patrol.read");
  const { db } = ctx;
  const slot = db.slots.find((s) => s.id === slotId);
  if (!slot) throw new NotFoundError("Không tìm thấy ô tuần tra.");
  const site = assertSiteInScope(ctx, slot.siteId);
  const sub = db.submissions.find((s) => s.slotId === slotId);
  const schedule = db.schedules.find((s) => s.id === slot.scheduleId)!;
  const checklist = db.checklists.find((c) => c.id === schedule.checklistTemplateId)!;
  const emp = sub ? db.employees.find((e) => e.id === sub.employeeId) : undefined;
  return {
    slot, status: computeSlotStatus(slot, sub, ctx.now), site, point: db.patrolPoints.find((p) => p.id === slot.patrolPointId)!, minPhotos: schedule.minPhotos,
    checklist: checklist.items.map((it) => ({ content: it.content, required: it.required, result: sub?.answers.find((a) => a.itemId === it.id)?.result ?? null })),
    submission: sub ? {
      capturedAt: sub.capturedAtDevice, receivedAt: sub.receivedAtServer, employeeName: emp?.fullName ?? "", employeeCode: emp?.code ?? "",
      photos: sub.photoUrls, note: sub.note, nearDuplicate: sub.nearDuplicate,
      driftMinutes: sub.receivedAtServer ? Math.round((Date.parse(sub.receivedAtServer) - Date.parse(sub.capturedAtDevice)) / 60_000) : null,
    } : null,
    incident: sub ? db.incidents.find((i) => i.submissionId === sub.id) ?? null : null,
  };
}
```

- [ ] **Step 5: Cài đặt `sites.ts`**

`apps/web/src/lib/data/sites.ts`:
```ts
import { generateSlots, summarizeStatuses, computeSlotStatus } from "@/lib/domain/patrol";
import { patrolPointSchema, patrolScheduleSchema } from "@/lib/domain/patrol-schema";
import { can } from "@/lib/domain/permissions";
import { addDays, toVnDate } from "@/lib/domain/time";
import type {
  AuditEntry, Branch, ChecklistTemplate, Customer, CustomerContact, DailyReport, ID, ISODate, PatrolPoint, PatrolSchedule, Project, Site,
} from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { submissionIndex } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface SiteRow { id: ID; code: string; name: string; customerName: string; projectName: string; branchId: ID; branchName: string; commanderName: string | null; pointCount: number; compliance7d: number | null; status: Site["status"] }
export interface SiteDetail {
  site: Site; customer: Customer; project: Project; branch: Branch; commanderName: string | null; contacts: CustomerContact[];
  points: PatrolPoint[]; schedules: (PatrolSchedule & { pointName: string; checklistName: string })[]; checklists: ChecklistTemplate[];
  staff: { employeeId: ID; name: string; code: string; role: "Bảo vệ" | "Chỉ huy"; since: ISODate }[];
  reports: DailyReport[]; compliance7d: number | null; activity: AuditEntry[]; userNames: Record<ID, string>; can: { configure: boolean };
}

const projectOf = (db: Db, siteId: ID) => db.projects.find((p) => db.projectSites.some((ps) => ps.siteId === siteId && ps.projectId === p.id && ps.toDate === null))!;
const commanderOf = (db: Db, siteId: ID) => {
  const a = db.assignments.find((x) => x.siteId === siteId && x.endDate === null && x.assignmentRole === "commander");
  return a ? db.employees.find((e) => e.id === a.employeeId)?.fullName ?? null : null;
};

export function compliance7d(db: Db, siteId: ID, now: Date): number | null {
  const from = addDays(toVnDate(now), -6);
  const subs = submissionIndex(db);
  const statuses = db.slots.filter((s) => s.siteId === siteId && s.slotDate >= from && s.slotDate <= toVnDate(now)).map((s) => computeSlotStatus(s, subs.get(s.id), now));
  return summarizeStatuses(statuses).compliancePct;
}

export function listSiteRows(ctx: Ctx): SiteRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  return sitesInScope(db, ctx.scope).map((s) => ({
    id: s.id, code: s.code, name: s.name, customerName: db.customers.find((c) => c.id === s.customerId)?.name ?? "", projectName: projectOf(db, s.id).name,
    branchId: s.branchId, branchName: db.branches.find((b) => b.id === s.branchId)?.name ?? "", commanderName: commanderOf(db, s.id),
    pointCount: db.patrolPoints.filter((p) => p.siteId === s.id && p.active).length, compliance7d: compliance7d(db, s.id, ctx.now), status: s.status,
  }));
}

export function getSiteDetail(ctx: Ctx, id: ID): SiteDetail {
  requirePerm(ctx, "site.read");
  const site = assertSiteInScope(ctx, id);
  const { db } = ctx;
  const points = db.patrolPoints.filter((p) => p.siteId === id);
  return {
    site, customer: db.customers.find((c) => c.id === site.customerId)!, project: projectOf(db, id), branch: db.branches.find((b) => b.id === site.branchId)!,
    commanderName: commanderOf(db, id), contacts: db.contacts.filter((c) => c.customerId === site.customerId),
    points,
    schedules: db.schedules.filter((s) => s.siteId === id).map((s) => ({ ...s, pointName: points.find((p) => p.id === s.patrolPointId)?.name ?? "", checklistName: db.checklists.find((c) => c.id === s.checklistTemplateId)?.name ?? "" })),
    checklists: db.checklists,
    staff: db.assignments.filter((a) => a.siteId === id && a.endDate === null).map((a) => {
      const e = db.employees.find((x) => x.id === a.employeeId)!;
      return { employeeId: e.id, name: e.fullName, code: e.code, role: a.assignmentRole === "commander" ? "Chỉ huy" as const : "Bảo vệ" as const, since: a.startDate };
    }).sort((a, b) => (a.role === b.role ? a.code.localeCompare(b.code) : a.role === "Chỉ huy" ? -1 : 1)),
    reports: db.dailyReports.filter((r) => r.siteId === id).sort((a, b) => b.reportDate.localeCompare(a.reportDate)),
    compliance7d: compliance7d(db, id, ctx.now), activity: auditFor(db, "site", id),
    userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { configure: can(ctx.user, "patrol.configure") },
  };
}

export function addPatrolPoint(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "patrol.configure");
  const site = assertSiteInScope(ctx, siteId);
  const parsed = patrolPointSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const n = ctx.db.patrolPoints.filter((p) => p.siteId === siteId).length + 1;
  const point: PatrolPoint = { id: nextId("pt"), siteId, code: `${site.code}-P${n}`, name: parsed.data.name, instruction: parsed.data.instruction, active: true };
  ctx.db.patrolPoints.push(point);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "patrol_point.create", entityType: "site", entityId: siteId, summary: `Thêm điểm tuần tra ${point.code} – ${point.name}`, before: null, after: point });
  return { ok: true, data: { id: point.id, code: point.code } };
}

export function addPatrolSchedule(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "patrol.configure");
  assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const parsed = patrolScheduleSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const point = db.patrolPoints.find((p) => p.id === v.patrolPointId);
  if (!point || point.siteId !== siteId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { patrolPointId: "Điểm tuần tra không thuộc mục tiêu này" } };
  if (!db.checklists.some((c) => c.id === v.checklistTemplateId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checklistTemplateId: "Chọn checklist" } };
  const project = projectOf(db, siteId);
  if (!project) throw new ForbiddenError("Mục tiêu chưa thuộc dự án nào đang hiệu lực.");
  const schedule: PatrolSchedule = { id: nextId("sch"), projectId: project.id, siteId, ...v, daysOfWeek: [...new Set(v.daysOfWeek)].sort() };
  db.schedules.push(schedule);
  // Ngày đã sinh ô trước đó (thường là hôm nay/ngày mai) phải có ô của lịch mới
  for (const date of db.slotDates) db.slots.push(...generateSlots(schedule, date));
  recordAudit(db, {
    userId: ctx.user.id, action: "patrol_schedule.create", entityType: "site", entityId: siteId,
    summary: `Thêm lịch tuần tra ${point.code}: ${v.windowStart}–${v.windowEnd}, mỗi ${v.intervalMinutes} phút, ân hạn ${v.graceMinutes} phút`, before: null, after: schedule,
  });
  return { ok: true, data: { id: schedule.id } };
}
```

- [ ] **Step 6: Chạy unit test → PASS.** `corepack pnpm test tests/unit/patrol-data.test.ts tests/unit/sites-data.test.ts`

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/lib apps/web/tests/unit
git commit -m "feat(data): lưới tuần tra theo mục tiêu/ngày, chi tiết ô, ngoại lệ, cấu hình điểm và lịch tuần tra

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Màn giám sát tuần tra (PatrolGrid, sheet xem ô, ngoại lệ)

**Files:**
- Create: `apps/web/src/components/patrol/patrol-grid.tsx`, `slot-detail.tsx`, `slot-sheet.tsx`, `exception-list.tsx`, `kpi-row.tsx`
- Create: `apps/web/src/app/(admin)/tuan-tra/page.tsx`
- Test: `apps/web/tests/e2e/patrol-monitor.spec.ts`

**Interfaces:**
- Consumes: `patrolBoard`, `getSlotDetail`, `projectOptions`, `SiteBoard`, `BoardException`, `SlotDetail` (Task 8); `SLOT_STATUS_META`, `toneClasses` (1a Task 10); `KpiCard`, `SectionCard`, `PageHeader`; `UrlSelect`, `UrlDate` (Task 7); `sitesInScope`; `formatTime`, `formatDateTime`, `formatPercent`.
- Produces:
  - `PatrolGrid({ board, variant, hrefFor? }: { board: SiteBoard; variant: "admin" | "client"; hrefFor?: (slotId: string) => string })` – server component. Mỗi ô có `data-slot-id`, `data-status`, tên truy cập `"<điểm> <giờ mở>–<giờ hạn>: <nhãn>"`. Hàng có `data-point-id`. Kèm chú giải trạng thái.
  - `PatrolKpiRow({ summary }: { summary: StatusSummary })` – 6 thẻ: Tuân thủ, Đúng giờ, Trễ, Bỏ sót, Không an toàn, Chờ đồng bộ (dùng lại ở trang báo cáo ngày, 1c).
  - `SlotDetailView({ d }: { d: SlotDetail })` – thứ tự đúng spec 6.5 "Ô tuần tra": Ảnh → Checklist → Thời gian → Người chụp → Cờ chống gian lận → Sự cố liên quan.
  - `SlotSheet({ children, title })` – client, đóng sheet thì xóa tham số `o`.
  - `ExceptionList({ items, hrefFor })`.
  - Route `/tuan-tra?ngay=<yyyy-MM-dd>&du-an=<id>&muc-tieu=<id>&o=<slotId>`.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/patrol-monitor.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { computeSlotStatus, summarizeStatuses } from "@/lib/domain/patrol";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { formatPercent } from "@/lib/domain/format";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("KPI tuân thủ hôm nay khớp dữ liệu, số ô trên lưới khớp tổng", async ({ page }) => {
  const db = seedNow();
  const now = new Date(DEMO_NOW);
  const statuses = db.slots.filter((s) => s.slotDate === "2026-12-10").map((s) => computeSlotStatus(s, db.submissions.find((x) => x.slotId === s.id), now));
  const sum = summarizeStatuses(statuses);
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra");
  await expect(page.getByTestId("kpi-compliance")).toContainText(formatPercent(sum.compliancePct));
  await expect(page.getByTestId("kpi-missed")).toContainText(String(sum.missed));
  await expect(page.locator("[data-slot-id]")).toHaveCount(sum.total);
  await expect(page.locator('[data-status="missed"]')).toHaveCount(sum.missed);
});

test("bấm ô đúng giờ mở sheet có ảnh, giờ thiết bị, giờ server; Esc đóng và xóa tham số", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra?ngay=2026-12-09");
  await page.locator('a[data-status="on_time"]').first().click();
  await expect(page).toHaveURL(/o=/);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("img", { name: /Ảnh tuần tra/ }).first()).toBeVisible();
  await expect(sheet.getByText("Giờ thiết bị")).toBeVisible();
  await expect(sheet.getByText("Giờ server nhận")).toBeVisible();
  await expect(sheet.getByText("Đúng giờ")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).not.toHaveURL(/o=/);
});

test("chỉ huy chỉ thấy lưới mục tiêu mình; gõ URL mục tiêu khác bị chặn", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tuan-tra");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["An Phú Tower (demo)", "Ngoại lệ cần xử lý"]);
  await page.goto(`/tuan-tra?muc-tieu=${IDS.sites.s4}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("lọc dự án qua URL và bộ chọn", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tuan-tra");
  await page.getByLabel("Dự án").selectOption(IDS.projects.p1);
  await expect(page).toHaveURL(/du-an=p-01/);
  await expect(page.getByRole("table")).toHaveCount(2);
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt component tuần tra**

`apps/web/src/components/patrol/patrol-grid.tsx`:
```tsx
import Link from "next/link";
import { SLOT_STATUS_META, toneClasses } from "@/components/patterns/status-config";
import { formatDate, formatTime } from "@/lib/domain/format";
import type { SiteBoard } from "@/lib/data/patrol";
import type { SlotStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const LEGEND: SlotStatus[] = ["on_time", "late", "missed", "unsafe", "pending_sync", "upcoming"];

export function PatrolLegend() {
  return (
    <ul aria-label="Chú giải trạng thái" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {LEGEND.map((s) => { const m = SLOT_STATUS_META[s]; return (
        <li key={s} className="flex items-center gap-1.5"><span aria-hidden className={cn("grid size-4 place-items-center rounded", toneClasses(m.tone).solid)}><m.icon className="size-3" /></span>{m.label}</li>
      ); })}
    </ul>
  );
}

export function PatrolGrid({ board, variant, hrefFor }: { board: SiteBoard; variant: "admin" | "client"; hrefFor?: (slotId: string) => string }) {
  const size = variant === "admin" ? "size-7" : "size-6";
  if (board.rows.length === 0) return <p className="text-sm text-muted-foreground">Mục tiêu chưa có điểm tuần tra.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-1 text-xs">
        <caption className="sr-only">Lưới tuần tra {board.site.name} ngày {formatDate(board.date)}</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-card pr-3 text-left font-medium text-muted-foreground">Điểm tuần tra</th>
            {board.columns.map((c) => <th key={c} scope="col" className="w-7 text-center font-mono font-normal text-muted-foreground">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {board.rows.map((r) => (
            <tr key={r.point.id} data-point-id={r.point.id}>
              <th scope="row" className="sticky left-0 z-10 max-w-[12rem] truncate bg-card pr-3 text-left font-medium">
                {r.point.name}<span className="block font-mono text-[10px] font-normal text-muted-foreground">{r.point.code}</span>
              </th>
              {r.cells.map((c, i) => {
                if (!c) return <td key={i} aria-hidden className={size} />;
                const m = SLOT_STATUS_META[c.status];
                const label = `${r.point.name} ${formatTime(c.opensAt)}–${formatTime(c.dueAt)}: ${m.label}`;
                const cls = cn("grid place-items-center rounded transition-transform", size, toneClasses(m.tone).solid);
                const icon = <m.icon aria-hidden className="size-3.5" />;
                return (
                  <td key={c.slotId} className="p-0">
                    {variant === "admin" && hrefFor ? (
                      <Link href={hrefFor(c.slotId)} scroll={false} data-slot-id={c.slotId} data-status={c.status} aria-label={label} title={label}
                        className={cn(cls, "hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}>{icon}</Link>
                    ) : (
                      <span data-slot-id={c.slotId} data-status={c.status} role="img" aria-label={label} title={label} className={cls}>{icon}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

`apps/web/src/components/patrol/kpi-row.tsx`:
```tsx
import { CircleCheck, CircleX, Clock, CloudUpload, Gauge, TriangleAlert } from "lucide-react";
import { KpiCard } from "@/components/patterns/kpi-card";
import { formatNumber, formatPercent } from "@/lib/domain/format";
import type { StatusSummary } from "@/lib/domain/patrol";

export function PatrolKpiRow({ summary }: { summary: StatusSummary }) {
  const items = [
    { id: "compliance", label: "Tuân thủ", value: formatPercent(summary.compliancePct), icon: Gauge },
    { id: "on-time", label: "Đúng giờ", value: formatNumber(summary.on_time), icon: CircleCheck },
    { id: "late", label: "Trễ", value: formatNumber(summary.late), icon: Clock },
    { id: "missed", label: "Bỏ sót", value: formatNumber(summary.missed), icon: CircleX },
    { id: "unsafe", label: "Không an toàn", value: formatNumber(summary.unsafe), icon: TriangleAlert },
    { id: "pending", label: "Chờ đồng bộ", value: formatNumber(summary.pending_sync), icon: CloudUpload },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {items.map((i) => <div key={i.id} data-testid={`kpi-${i.id}`}><KpiCard label={i.label} value={i.value} icon={i.icon} /></div>)}
    </div>
  );
}
```

`apps/web/src/components/patrol/slot-detail.tsx`:
```tsx
import Link from "next/link";
import { CircleCheck, CircleX, Flag } from "lucide-react";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { formatDateTime, formatTime } from "@/lib/domain/format";
import type { SlotDetail } from "@/lib/data/patrol";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-2"><h3 className="text-sm font-semibold">{title}</h3>{children}</section>;
}

export function SlotDetailView({ d }: { d: SlotDetail }) {
  const s = d.submission;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2"><StatusChip status={d.status} /><span className="text-sm text-muted-foreground">{d.site.name}</span></div>
      <Block title="Ảnh">
        {s ? <div className="grid grid-cols-2 gap-2">{s.photos.map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh data URL/blob từ kho giả, không qua next/image
          <img key={i} src={p} alt={`Ảnh tuần tra ${d.point.name} ${i + 1}`} className="aspect-[4/3] w-full rounded-md border object-cover" />
        ))}</div> : <p className="text-sm text-muted-foreground">Chưa có ảnh.</p>}
      </Block>
      <Block title="Checklist">
        <ul className="space-y-1 text-sm">{d.checklist.map((c, i) => (
          <li key={i} className="flex items-start gap-2">
            {c.result === "safe" ? <CircleCheck aria-hidden className="mt-0.5 size-4 text-status-on-time-fg" /> : c.result === "unsafe" ? <CircleX aria-hidden className="mt-0.5 size-4 text-status-missed-fg" /> : <span aria-hidden className="mt-0.5 size-4" />}
            <span>{c.content}<span className="sr-only">: {c.result === "safe" ? "an toàn" : c.result === "unsafe" ? "không an toàn" : "chưa kiểm"}</span></span>
          </li>
        ))}</ul>
      </Block>
      <Block title="Thời gian">
        <DefinitionList items={[
          { label: "Khung giờ", value: `${formatTime(d.slot.opensAt)}–${formatTime(d.slot.dueAt)} (ân hạn đến ${formatTime(d.slot.graceUntil)})` },
          { label: "Giờ thiết bị", value: s ? formatDateTime(s.capturedAt) : null },
          { label: "Giờ server nhận", value: s?.receivedAt ? formatDateTime(s.receivedAt) : s ? "Chưa nhận (chờ đồng bộ)" : null },
          { label: "Số ảnh tối thiểu", value: String(d.minPhotos) },
        ]} />
      </Block>
      <Block title="Người chụp">
        <DefinitionList items={[{ label: "Nhân viên", value: s ? `${s.employeeName} (${s.employeeCode})` : null }, { label: "Điểm", value: `${d.point.name} – ${d.point.code}` }]} />
      </Block>
      <Block title="Kiểm tra chống gian lận">
        <ul className="space-y-1 text-sm">
          <li>{s?.nearDuplicate ? <span className="inline-flex items-center gap-1 text-status-late-fg"><Flag aria-hidden className="size-4" />Ảnh gần giống ảnh đã nộp trước đó</span> : "Không phát hiện ảnh gần giống."}</li>
          <li>{s && s.driftMinutes !== null && Math.abs(s.driftMinutes) > 5 ? <span className="inline-flex items-center gap-1 text-status-late-fg"><Flag aria-hidden className="size-4" />Giờ server nhận chênh {s.driftMinutes} phút so với giờ thiết bị</span> : "Giờ thiết bị và giờ server khớp."}</li>
        </ul>
      </Block>
      <Block title="Sự cố liên quan">
        {d.incident ? <p className="text-sm"><Link className="underline" href={`/su-co?ma=${d.incident.id}`}>{d.incident.incidentType}</Link> – {d.incident.description}</p> : <p className="text-sm text-muted-foreground">Không có.</p>}
      </Block>
    </div>
  );
}
```

`apps/web/src/components/patrol/slot-sheet.tsx`:
```tsx
"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function SlotSheet({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const close = () => { const next = new URLSearchParams(sp.toString()); next.delete("o"); router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }); };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) close(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader><SheetTitle>{title}</SheetTitle></SheetHeader>
        <div className="px-4 pb-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
```

`apps/web/src/components/patrol/exception-list.tsx`:
```tsx
import Link from "next/link";
import { StatusChip } from "@/components/patterns/status-chip";
import type { BoardException } from "@/lib/data/patrol";

export function ExceptionList({ items, hrefFor }: { items: BoardException[]; hrefFor: (slotId: string) => string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Không có ngoại lệ.</p>;
  return (
    <ul className="divide-y">
      {items.map((x) => (
        <li key={x.slotId}>
          <Link href={hrefFor(x.slotId)} scroll={false} className="flex items-start justify-between gap-2 py-2 text-sm hover:bg-muted/50">
            <span className="min-w-0"><span className="block truncate font-medium">{x.pointName}</span><span className="block truncate text-xs text-muted-foreground">{x.siteName} · {x.window}</span></span>
            <StatusChip size="sm" status={x.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 4: Cài đặt trang**

`apps/web/src/app/(admin)/tuan-tra/page.tsx`:
```tsx
import { PatrolGrid, PatrolLegend } from "@/components/patrol/patrol-grid";
import { ExceptionList } from "@/components/patrol/exception-list";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import { SlotDetailView } from "@/components/patrol/slot-detail";
import { SlotSheet } from "@/components/patrol/slot-sheet";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { UrlDate, UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getSlotDetail, patrolBoard, projectOptions } from "@/lib/data/patrol";
import { sitesInScope } from "@/lib/data/scope";
import { formatPercent } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";

export const metadata = { title: "Giám sát tuần tra" };
type SP = { ngay?: string; "du-an"?: string; "muc-tieu"?: string; o?: string };

export default async function PatrolMonitorPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await getCtx("patrol.read");
  const date = sp.ngay && /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay) ? sp.ngay : toVnDate(ctx.now);
  const board = guardPage(() => patrolBoard(ctx, { date, projectId: sp["du-an"] || undefined, siteId: sp["muc-tieu"] || undefined }));
  const detail = sp.o ? guardPage(() => getSlotDetail(ctx, sp.o!)) : null;
  const base = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "o" && v) as [string, string][]);
  const hrefFor = (slotId: string) => { const q = new URLSearchParams(base); q.set("o", slotId); return `/tuan-tra?${q}`; };
  return (
    <>
      <PageHeader title="Giám sát tuần tra" description="Mỗi ô là một lượt tuần tra tại một điểm trong một khung giờ." />
      <div className="flex flex-wrap items-end gap-3">
        <UrlDate param="ngay" label="Ngày" value={date} />
        <UrlSelect param="du-an" label="Dự án" value={sp["du-an"] ?? ""} options={projectOptions(ctx)} allLabel="Tất cả dự án" />
        <UrlSelect param="muc-tieu" label="Mục tiêu" value={sp["muc-tieu"] ?? ""} options={sitesInScope(ctx.db, ctx.scope).map((s) => ({ value: s.id, label: s.name }))} allLabel="Tất cả mục tiêu" />
      </div>
      <PatrolKpiRow summary={board.summary} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {board.boards.map((b) => (
            <SectionCard key={b.site.id} title={b.site.name} description={`Tuân thủ ${formatPercent(b.summary.compliancePct)} · ${b.summary.total} ô`}>
              <PatrolGrid board={b} variant="admin" hrefFor={hrefFor} />
            </SectionCard>
          ))}
          <PatrolLegend />
        </div>
        <SectionCard title="Ngoại lệ cần xử lý" className="xl:sticky xl:top-20 xl:self-start"><ExceptionList items={board.exceptions} hrefFor={hrefFor} /></SectionCard>
      </div>
      {detail && <SlotSheet title={`${detail.point.name} · ${detail.point.code}`}><SlotDetailView d={detail} /></SlotSheet>}
    </>
  );
}
```
Ghi chú: `SectionCard` render tiêu đề bằng `<h2>` – test "chỉ huy" dựa vào đúng 2 heading cấp 2 (một lưới + "Ngoại lệ cần xử lý"); `PageHeader` dùng `<h1>`.

- [ ] **Step 5: Chạy E2E → PASS.** `corepack pnpm e2e --project=desktop tests/e2e/patrol-monitor.spec.ts`

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(tuan-tra): màn giám sát tuần tra với lưới trạng thái, KPI, ngoại lệ, sheet xem ô

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Dự án & mục tiêu – danh sách, chi tiết, cấu hình điểm và lịch tuần tra

**Files:**
- Create: `apps/web/src/app/(admin)/muc-tieu/page.tsx`, `site-table.tsx`, `actions.ts`
- Create: `apps/web/src/app/(admin)/muc-tieu/[id]/page.tsx`, `schedule-form.tsx`
- Test: `apps/web/tests/e2e/site-config.spec.ts`

**Interfaces:**
- Consumes: Task 8 (`listSiteRows`, `getSiteDetail`, `addPatrolPoint`, `addPatrolSchedule`, `patrolScheduleSchema`, `windowMinutes`), `generateSlots`, `addDays`, `toVnDate`; pattern `DataTable`, `RecordLayout`, `RecordHeader`, `SectionCard`, `SimpleTable`, `FormDialog`, `SchemaForm`, `FieldSpec`, `StatusChip`, `selectClass`, `Field`, `FieldRow`.
- Produces: route `/muc-tieu` và `/muc-tieu/[id]?tab=tong-quan|tuan-tra|nhan-su|bao-cao` (thứ tự tab đúng spec 6.4); server action `addPatrolPointAction(siteId, values)`, `addPatrolScheduleAction(siteId, values)`; `ScheduleForm({ siteId, points, checklists, tomorrow })` (client) có phần **xem trước số ô ngày mai**.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/site-config.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("thêm điểm Cổng phụ + lịch 22:00–06:00 mỗi 60 phút, ân hạn 10 → lưới ngày mai có đúng 8 ô cho điểm mới", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await expect(page.getByRole("tab")).toHaveText(["Tổng quan", "Tuần tra", "Nhân sự", "Báo cáo", "Hoạt động"]);

  await page.getByRole("button", { name: "Thêm điểm tuần tra" }).click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Tên điểm/).fill("Cổng phụ");
  await dlg.getByLabel(/^Hướng dẫn tại điểm/).fill("Kiểm tra khóa cổng phụ, chụp toàn cảnh.");
  await dlg.getByRole("button", { name: "Lưu điểm tuần tra" }).click();
  await expect(page.locator("#diem-tuan-tra").getByText("S01-P5")).toBeVisible();

  await page.getByRole("button", { name: "Thêm lịch tuần tra" }).click();
  dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Điểm tuần tra/).selectOption({ label: "S01-P5 – Cổng phụ" });
  await dlg.getByRole("button", { name: "Mọi ngày" }).click();
  await dlg.getByLabel(/^Giờ bắt đầu/).fill("22:00");
  await dlg.getByLabel(/^Giờ kết thúc/).fill("06:00");
  await dlg.getByLabel(/^Chu kỳ/).fill("60");
  await dlg.getByLabel(/^Ân hạn/).fill("10");
  await dlg.getByLabel(/^Checklist/).selectOption({ label: "Checklist tuần tra cơ bản" });
  await expect(dlg.getByTestId("xem-truoc-o")).toHaveText("Ngày mai (11/12/2026) sinh 8 ô, từ 22:00 đến 06:00 hôm sau.");
  await dlg.getByRole("button", { name: "Lưu lịch tuần tra" }).click();
  await expect(page.locator("#lich-tuan-tra").getByText("22:00–06:00")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText(/Thêm lịch tuần tra S01-P5/)).toBeVisible();

  await page.goto(`/tuan-tra?ngay=2026-12-11&muc-tieu=${IDS.sites.s1}`);
  const row = page.locator("tr", { has: page.getByRole("rowheader", { name: /Cổng phụ/ }) });
  await expect(row.locator("[data-slot-id]")).toHaveCount(8);
  await expect(row.locator('[data-status="upcoming"]')).toHaveCount(8);
});

test("lịch sai chu kỳ báo lỗi tại trường", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await page.getByRole("button", { name: "Thêm lịch tuần tra" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Chu kỳ/).fill("5");
  await dlg.getByRole("button", { name: "Lưu lịch tuần tra" }).click();
  await expect(dlg.getByText("Chu kỳ từ 15 đến 240 phút")).toBeVisible();
  await expect(dlg.getByText("Chọn ít nhất một ngày")).toBeVisible();
});

test("chỉ huy xem được mục tiêu mình nhưng không có nút cấu hình; mục tiêu khác bị chặn", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto(`/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`);
  await expect(page.getByRole("heading", { name: "Điểm tuần tra" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm điểm tuần tra" })).toHaveCount(0);
  await page.goto(`/muc-tieu/${IDS.sites.s4}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Action, danh sách**

`apps/web/src/app/(admin)/muc-tieu/actions.ts`:
```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { addPatrolPoint, addPatrolSchedule } from "@/lib/data/sites";

export async function addPatrolPointAction(siteId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addPatrolPoint(ctx, siteId, values));
  if (res.ok) revalidatePath(`/muc-tieu/${siteId}`);
  return res;
}
export async function addPatrolScheduleAction(siteId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => addPatrolSchedule(ctx, siteId, values));
  if (res.ok) { revalidatePath(`/muc-tieu/${siteId}`); revalidatePath("/tuan-tra"); }
  return res;
}
```

`apps/web/src/app/(admin)/muc-tieu/site-table.tsx`:
```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/patterns/data-table";
import type { SiteRow } from "@/lib/data/sites";
import { formatPercent } from "@/lib/domain/format";

const columns: ColumnDef<SiteRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ getValue }) => <span className="font-mono text-xs">{String(getValue())}</span> },
  { accessorKey: "name", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row }) => <Link className="font-medium hover:underline" href={`/muc-tieu/${row.original.id}`}>{row.original.name}</Link> },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" } },
  { accessorKey: "projectName", header: "Dự án", meta: { label: "Dự án" } },
  { accessorKey: "branchId", header: "Chi nhánh", meta: { label: "Chi nhánh" }, cell: ({ row }) => row.original.branchName },
  { accessorKey: "commanderName", header: "Chỉ huy", meta: { label: "Chỉ huy" } },
  { accessorKey: "pointCount", header: "Điểm tuần tra", meta: { label: "Điểm tuần tra" }, cell: ({ getValue }) => <span className="tabular">{String(getValue())}</span> },
  { accessorKey: "compliance7d", header: "Tuân thủ 7 ngày", meta: { label: "Tuân thủ 7 ngày" }, cell: ({ getValue }) => <span className="tabular">{formatPercent(getValue() as number | null)}</span> },
];

export function SiteTable({ rows }: { rows: SiteRow[] }) {
  const branches = [...new Map(rows.map((r) => [r.branchId, { value: r.branchId, label: r.branchName }])).values()];
  return <DataTable<SiteRow> tableId="muc-tieu" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.name} ${r.code} ${r.customerName}`} searchPlaceholder="Tìm mục tiêu, khách hàng" facets={[{ columnId: "branchId", title: "Chi nhánh", options: branches }]} />;
}
```

`apps/web/src/app/(admin)/muc-tieu/page.tsx`:
```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listSiteRows } from "@/lib/data/sites";
import { SiteTable } from "./site-table";

export const metadata = { title: "Dự án & mục tiêu" };

export default async function SitesPage() {
  const ctx = await getCtx("site.read");
  return (<><PageHeader title="Dự án & mục tiêu" description="Mục tiêu bảo vệ trong phạm vi đang chọn. Hồ sơ khách hàng và dự án đầy đủ có ở đợt 2." /><SiteTable rows={listSiteRows(ctx)} /></>);
}
```

- [ ] **Step 4: Form lịch tuần tra có xem trước**

`apps/web/src/app/(admin)/muc-tieu/[id]/schedule-form.tsx`:
```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldRow } from "@/components/patterns/field";
import { useFormHost } from "@/components/patterns/form-host";
import { selectClass } from "@/components/patterns/schema-form";
import { formatDate } from "@/lib/domain/format";
import { generateSlots } from "@/lib/domain/patrol";
import { patrolScheduleSchema } from "@/lib/domain/patrol-schema";
import { addPatrolScheduleAction } from "../actions";

const DAYS = [{ v: "1", l: "T2" }, { v: "2", l: "T3" }, { v: "3", l: "T4" }, { v: "4", l: "T5" }, { v: "5", l: "T6" }, { v: "6", l: "T7" }, { v: "0", l: "CN" }];

export function ScheduleForm({ siteId, points, checklists, tomorrow }: { siteId: string; points: { value: string; label: string }[]; checklists: { value: string; label: string }[]; tomorrow: string }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({
    resolver: zodResolver(patrolScheduleSchema as never),
    defaultValues: { patrolPointId: "", daysOfWeek: [], windowStart: "", windowEnd: "", intervalMinutes: "60", graceMinutes: "10", minPhotos: "1", checklistTemplateId: "", effectiveFrom: tomorrow, effectiveTo: "" },
  });
  const v = useWatch({ control: form.control });
  const err = (k: string) => form.formState.errors[k]?.message as string | undefined;
  const aria = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-loi` : undefined });

  const preview = (() => {
    const parsed = patrolScheduleSchema.safeParse({ ...v, patrolPointId: v.patrolPointId || "x", checklistTemplateId: v.checklistTemplateId || "x", daysOfWeek: v.daysOfWeek?.length ? v.daysOfWeek : ["0", "1", "2", "3", "4", "5", "6"] });
    if (!parsed.success) return "Nhập cửa sổ giờ và chu kỳ để xem trước số ô.";
    const slots = generateSlots({ id: "xem-truoc", projectId: "", siteId, ...parsed.data, daysOfWeek: (v.daysOfWeek ?? []).map(Number) }, tomorrow);
    if (!v.daysOfWeek?.length || slots.length === 0) return `Ngày mai (${formatDate(tomorrow)}) không sinh ô nào.`;
    const overnight = parsed.data.windowEnd <= parsed.data.windowStart;
    return `Ngày mai (${formatDate(tomorrow)}) sinh ${slots.length} ô, từ ${parsed.data.windowStart} đến ${parsed.data.windowEnd}${overnight ? " hôm sau" : ""}.`;
  })();

  const onSubmit = form.handleSubmit(() => start(async () => {
    const res = await addPatrolScheduleAction(siteId, form.getValues());
    if (!res.ok) { if (res.fieldErrors) for (const [k, m] of Object.entries(res.fieldErrors)) form.setError(k, { message: m }); else toast.error(res.error); return; }
    toast.success("Đã thêm lịch tuần tra"); close(); router.refresh();
  }));

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Điểm tuần tra" htmlFor="patrolPointId" required error={err("patrolPointId")}>
        <select id="patrolPointId" className={selectClass} {...aria("patrolPointId")} {...form.register("patrolPointId")}><option value="">Chọn…</option>{points.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select>
      </Field>
      <fieldset className="space-y-2" aria-describedby={err("daysOfWeek") ? "daysOfWeek-loi" : undefined}>
        <legend className="text-sm font-medium">Ngày trong tuần<span aria-hidden className="text-destructive"> *</span></legend>
        <div className="flex flex-wrap items-center gap-2">
          {DAYS.map((d) => (
            <label key={d.v} className="flex items-center gap-1 rounded-md border px-2 py-1 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent">
              <input type="checkbox" value={d.v} {...form.register("daysOfWeek")} className="accent-[var(--primary)]" />{d.l}
            </label>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => form.setValue("daysOfWeek", DAYS.map((d) => d.v), { shouldDirty: true })}>Mọi ngày</Button>
        </div>
        {err("daysOfWeek") && <p id="daysOfWeek-loi" role="alert" className="text-sm text-destructive">{err("daysOfWeek")}</p>}
      </fieldset>
      <FieldRow>
        <Field label="Giờ bắt đầu" htmlFor="windowStart" required error={err("windowStart")}><Input id="windowStart" type="time" {...aria("windowStart")} {...form.register("windowStart")} /></Field>
        <Field label="Giờ kết thúc" htmlFor="windowEnd" required error={err("windowEnd")} hint="Nhỏ hơn giờ bắt đầu nghĩa là qua đêm."><Input id="windowEnd" type="time" {...aria("windowEnd")} {...form.register("windowEnd")} /></Field>
      </FieldRow>
      <FieldRow>
        <Field label="Chu kỳ (phút)" htmlFor="intervalMinutes" required error={err("intervalMinutes")}><Input id="intervalMinutes" inputMode="numeric" {...aria("intervalMinutes")} {...form.register("intervalMinutes")} /></Field>
        <Field label="Ân hạn (phút)" htmlFor="graceMinutes" required error={err("graceMinutes")}><Input id="graceMinutes" inputMode="numeric" {...aria("graceMinutes")} {...form.register("graceMinutes")} /></Field>
        <Field label="Số ảnh tối thiểu" htmlFor="minPhotos" required error={err("minPhotos")}>
          <select id="minPhotos" className={selectClass} {...form.register("minPhotos")}><option value="1">1</option><option value="2">2</option></select>
        </Field>
      </FieldRow>
      <Field label="Checklist" htmlFor="checklistTemplateId" required error={err("checklistTemplateId")}>
        <select id="checklistTemplateId" className={selectClass} {...aria("checklistTemplateId")} {...form.register("checklistTemplateId")}><option value="">Chọn…</option>{checklists.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
      </Field>
      <FieldRow>
        <Field label="Hiệu lực từ" htmlFor="effectiveFrom" required error={err("effectiveFrom")}><Input id="effectiveFrom" type="date" {...form.register("effectiveFrom")} /></Field>
        <Field label="Hiệu lực đến" htmlFor="effectiveTo" error={err("effectiveTo")}><Input id="effectiveTo" type="date" {...form.register("effectiveTo")} /></Field>
      </FieldRow>
      <p data-testid="xem-truoc-o" aria-live="polite" className="rounded-md bg-muted px-3 py-2 text-sm">{preview}</p>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Lưu lịch tuần tra</Button></div>
    </form>
  );
}
```
Lưu ý: `generateSlots` lọc theo `daysOfWeek` của chính ngày mai (11/12/2026 là thứ Sáu = 5) – nếu chưa chọn ngày nào, xem trước báo "không sinh ô nào". `daysOfWeek` từ checkbox là mảng chuỗi; schema `z.coerce.number()` đổi sang số.

- [ ] **Step 5: Trang chi tiết mục tiêu**

`apps/web/src/app/(admin)/muc-tieu/[id]/page.tsx`:
```tsx
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm, type FieldSpec } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getSiteDetail } from "@/lib/data/sites";
import { formatDate, formatPercent } from "@/lib/domain/format";
import { addDays, toVnDate } from "@/lib/domain/time";
import { addPatrolPointAction } from "../actions";
import { ScheduleForm } from "./schedule-form";

const POINT_FIELDS: FieldSpec[] = [
  { name: "name", label: "Tên điểm tuần tra", type: "text", required: true },
  { name: "instruction", label: "Hướng dẫn tại điểm", type: "textarea", required: true, hint: "Bảo vệ thấy hướng dẫn này trên app khi chụp." },
];
const DAY_LABEL = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const REPORT_STATUS = { draft: "Nháp", approved: "Đã duyệt", sent: "Đã gửi KH" } as const;

export default async function SiteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("site.read");
  const d = guardPage(() => getSiteDetail(ctx, id));
  const tomorrow = addDays(toVnDate(ctx.now), 1);
  const header = (
    <RecordHeader title={d.site.name} subtitle={<><span className="font-mono">{d.site.code}</span> · {d.customer.name}</>}
      meta={[
        { label: "Dự án hiệu lực", value: d.project.name }, { label: "Chi nhánh", value: d.branch.name }, { label: "Chỉ huy", value: d.commanderName ?? "—" },
        { label: "Địa chỉ", value: d.site.address }, { label: "Điểm tuần tra", value: String(d.points.length) }, { label: "Tuân thủ 7 ngày", value: formatPercent(d.compliance7d) },
      ]}
      actions={<Button asChild variant="outline"><Link href={`/tuan-tra?muc-tieu=${d.site.id}`}>Xem lưới tuần tra</Link></Button>} />
  );
  const tabs = [
    { value: "tong-quan", label: "Tổng quan", content: (<>
      <SectionCard id="vi-tri" title="Vị trí"><DefinitionList items={[{ label: "Địa chỉ", value: d.site.address }, { label: "Tọa độ", value: `${d.site.lat}, ${d.site.lng}`, mono: true }]} /></SectionCard>
      <SectionCard id="lien-he-tai-cho" title="Liên hệ tại chỗ">
        <SimpleTable caption="Người liên hệ" columns={["Họ tên", "Chức vụ", "Điện thoại", "Email", "Nhận báo cáo ngày"]} empty="Chưa có người liên hệ."
          rows={d.contacts.map((c) => ({ key: c.id, cells: [c.fullName, c.jobTitle, c.phone, c.email, c.receiveDailyReport ? "Có" : "Không"] }))} />
      </SectionCard>
      <SectionCard id="du-an" title="Dự án áp dụng"><DefinitionList items={[{ label: "Dự án", value: d.project.name }, { label: "Loại dịch vụ", value: d.project.serviceType }, { label: "Thời gian", value: `${formatDate(d.project.startDate)} – ${d.project.endDate ? formatDate(d.project.endDate) : "không thời hạn"}` }]} /></SectionCard>
    </>) },
    { value: "tuan-tra", label: "Tuần tra", content: (<>
      <SectionCard id="diem-tuan-tra" title="Điểm tuần tra" action={d.can.configure ? (
        <FormDialog title="Thêm điểm tuần tra" trigger={<Button variant="ghost" size="sm" className="h-7"><Plus aria-hidden className="size-3.5" />Thêm điểm tuần tra</Button>}>
          <SchemaForm schemaKey="patrolPoint" fields={POINT_FIELDS} defaults={{ name: "", instruction: "" }} action={addPatrolPointAction.bind(null, d.site.id)} submitLabel="Lưu điểm tuần tra" successMessage="Đã thêm điểm tuần tra" />
        </FormDialog>) : undefined}>
        <SimpleTable caption="Điểm tuần tra" columns={["Mã", "Tên", "Hướng dẫn", "Trạng thái"]} empty="Chưa có điểm tuần tra."
          rows={d.points.map((p) => ({ key: p.id, cells: [<span key="c" className="font-mono">{p.code}</span>, p.name, p.instruction, p.active ? "Đang dùng" : "Ngưng"] }))} />
      </SectionCard>
      <SectionCard id="lich-tuan-tra" title="Lịch tuần tra" action={d.can.configure ? (
        <FormDialog title="Thêm lịch tuần tra" trigger={<Button variant="ghost" size="sm" className="h-7"><Plus aria-hidden className="size-3.5" />Thêm lịch tuần tra</Button>}>
          <ScheduleForm siteId={d.site.id} tomorrow={tomorrow} points={d.points.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))} checklists={d.checklists.map((c) => ({ value: c.id, label: c.name }))} />
        </FormDialog>) : undefined}>
        <SimpleTable caption="Lịch tuần tra" columns={["Điểm", "Ngày", "Cửa sổ giờ", "Chu kỳ", "Ân hạn", "Ảnh tối thiểu", "Checklist", "Hiệu lực"]} empty="Chưa có lịch tuần tra."
          rows={d.schedules.map((s) => ({ key: s.id, cells: [s.pointName, s.daysOfWeek.length === 7 ? "Mọi ngày" : s.daysOfWeek.map((x) => DAY_LABEL[x]).join(", "), `${s.windowStart}–${s.windowEnd}`, `${s.intervalMinutes} phút`, `${s.graceMinutes} phút`, String(s.minPhotos), s.checklistName, `${formatDate(s.effectiveFrom)} – ${s.effectiveTo ? formatDate(s.effectiveTo) : "…"}`] }))} />
      </SectionCard>
      <SectionCard id="checklist" title="Checklist">
        {d.checklists.map((c) => (
          <div key={c.id} className="space-y-1"><p className="text-sm font-medium">{c.name} (phiên bản {c.version})</p>
            <ol className="list-decimal pl-5 text-sm">{c.items.map((it) => <li key={it.id}>{it.content}{it.required ? "" : " (không bắt buộc)"}</li>)}</ol></div>
        ))}
      </SectionCard>
    </>) },
    { value: "nhan-su", label: "Nhân sự", content: (
      <SectionCard id="dang-dieu-dong" title="Đang điều động">
        <SimpleTable caption="Nhân sự đang điều động" columns={["Mã NV", "Họ tên", "Vai trò", "Từ ngày"]} empty="Chưa có nhân sự."
          rows={d.staff.map((s) => ({ key: s.employeeId, cells: [<span key="c" className="font-mono">{s.code}</span>, <Link key="n" className="underline" href={`/nhan-su/${s.employeeId}`}>{s.name}</Link>, s.role, formatDate(s.since)] }))} />
      </SectionCard>
    ) },
    { value: "bao-cao", label: "Báo cáo", content: (
      <SectionCard id="bao-cao-ngay" title="Báo cáo ngày">
        <SimpleTable caption="Báo cáo ngày" columns={["Ngày", "Trạng thái", ""]} empty="Chưa có báo cáo."
          rows={d.reports.map((r) => ({ key: r.id, cells: [formatDate(r.reportDate), REPORT_STATUS[r.status], <Link key="l" className="underline" href={`/bao-cao-ngay/${r.id}`}>Mở báo cáo</Link>] }))} />
      </SectionCard>
    ) },
  ];
  return <RecordLayout header={header} tabs={tabs} activity={d.activity} users={d.userNames} />;
}
```

- [ ] **Step 6: Chạy E2E → PASS.** `corepack pnpm e2e --project=desktop tests/e2e/site-config.spec.ts`

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(muc-tieu): danh sách và chi tiết mục tiêu, thêm điểm và lịch tuần tra có xem trước số ô

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Tổng quan (dashboard theo phạm vi)

**Files:**
- Create: `apps/web/src/lib/data/dashboard.ts`
- Modify: `apps/web/src/app/(admin)/tong-quan/page.tsx` (thay trang tạm của 1a)
- Create: `apps/web/src/app/(admin)/tong-quan/compliance-chart.tsx`
- Test: `apps/web/tests/unit/dashboard-data.test.ts`, `apps/web/tests/e2e/dashboard-scope.spec.ts`

**Interfaces:**
- Consumes: `buildSiteBoard`, `boardExceptions`, `submissionIndex` (Task 8), `listEmployeeRows` (Task 1), `sitesInScope`, `summarizeStatuses`, `KpiCard`, `ExceptionList`, `SectionCard`.
- Produces:
  ```ts
  export interface DashboardData {
    today: StatusSummary; yesterday: StatusSummary;
    openIncidents: number; certExpiring: number; certExpired: number; pendingReports: number;
    bySite: { siteId: ID; name: string; compliance: number | null }[];   // hôm qua (ngày đã khép lại)
    exceptions: BoardException[];                                        // hôm nay, tối đa 8
    expiringList: { employeeId: ID; code: string; name: string; expiry: ISODate | null; status: CertStatus }[]; // tối đa 6
  }
  export function dashboardData(ctx: Ctx): DashboardData;
  ```
  `ComplianceChart({ data: { name: string; compliance: number | null }[] })` – client, recharts.

- [ ] **Step 1: Cài recharts**

```bash
cd apps/web && corepack pnpm add recharts@3.11.3
```
Trước khi viết biểu đồ, đọc skill `dataviz` nếu có trong môi trường thực thi (màu, nhãn giá trị, bảng thay thế cho trình đọc màn hình).

- [ ] **Step 2: Viết unit test (fail)**

`apps/web/tests/unit/dashboard-data.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { dashboardData } from "@/lib/data/dashboard";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("tổng quan", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("toàn công ty: 4 báo cáo chờ duyệt (s-01 đã duyệt), 1 sắp hết hạn, 1 hết hạn chứng chỉ", () => {
    const d = dashboardData(ctxFor(IDS.users.admin));
    expect(d.pendingReports).toBe(4);
    expect(d.certExpiring).toBe(1);
    expect(d.certExpired).toBe(1);
    expect(d.bySite).toHaveLength(5);
    expect(d.openIncidents).toBe(getDb().incidents.filter((i) => i.status !== "resolved").length);
  });
  it("phạm vi HCM: chỉ 2 mục tiêu, 2 báo cáo chờ duyệt", () => {
    const ctx = { ...ctxFor(IDS.users.admin), scope: { type: "branch" as const, branchId: IDS.branches.hcm } };
    const d = dashboardData(ctx);
    expect(d.bySite.map((s) => s.siteId)).toEqual([IDS.sites.s4, IDS.sites.s5]);
    expect(d.pendingReports).toBe(2);
  });
  it("ngoại lệ hôm nay tối đa 8", () => {
    expect(dashboardData(ctxFor(IDS.users.admin)).exceptions.length).toBeLessThanOrEqual(8);
  });
});
```

- [ ] **Step 3: Cài đặt `dashboard.ts`**

`apps/web/src/lib/data/dashboard.ts`:
```ts
import { summarizeStatuses, type StatusSummary } from "@/lib/domain/patrol";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import type { CertStatus } from "@/lib/domain/employee";
import { listEmployeeRows } from "./employees";
import { requirePerm } from "./guards";
import { boardExceptions, buildSiteBoard, submissionIndex, type BoardCell, type BoardException, type SiteBoard } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { can } from "@/lib/domain/permissions";

export interface DashboardData {
  today: StatusSummary; yesterday: StatusSummary; openIncidents: number; certExpiring: number; certExpired: number; pendingReports: number;
  bySite: { siteId: ID; name: string; compliance: number | null }[]; exceptions: BoardException[];
  expiringList: { employeeId: ID; code: string; name: string; expiry: ISODate | null; status: CertStatus }[];
}

const merge = (boards: SiteBoard[]) => summarizeStatuses(boards.flatMap((b) => b.rows.flatMap((r) => r.cells)).filter((c): c is BoardCell => c !== null).map((c) => c.status));

export function dashboardData(ctx: Ctx): DashboardData {
  requirePerm(ctx, "dashboard.read");
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const yesterday = addDays(today, -1);
  const sites = sitesInScope(db, ctx.scope);
  const siteIds = new Set(sites.map((s) => s.id));
  const subs = submissionIndex(db);
  const todayBoards = sites.map((s) => buildSiteBoard(db, s.id, today, ctx.now, subs));
  const yBoards = sites.map((s) => buildSiteBoard(db, s.id, yesterday, ctx.now, subs));
  const employees = can(ctx.user, "employee.read") ? listEmployeeRows(ctx) : [];
  const certRows = employees.filter((e) => e.status !== "terminated" && (e.certStatus === "expiring" || e.certStatus === "expired"));
  return {
    today: merge(todayBoards), yesterday: merge(yBoards),
    openIncidents: db.incidents.filter((i) => siteIds.has(i.siteId) && i.status !== "resolved").length,
    certExpiring: certRows.filter((e) => e.certStatus === "expiring").length,
    certExpired: certRows.filter((e) => e.certStatus === "expired").length,
    pendingReports: db.dailyReports.filter((r) => siteIds.has(r.siteId) && r.status === "draft").length,
    bySite: yBoards.map((b) => ({ siteId: b.site.id, name: b.site.name, compliance: b.summary.compliancePct })),
    exceptions: boardExceptions(todayBoards, 8),
    expiringList: certRows.sort((a, b) => (a.certExpiry ?? "").localeCompare(b.certExpiry ?? "")).slice(0, 6)
      .map((e) => ({ employeeId: e.id, code: e.code, name: e.fullName, expiry: e.certExpiry, status: e.certStatus })),
  };
}
```

- [ ] **Step 4: Chạy unit test → PASS.**

- [ ] **Step 5: Viết E2E phạm vi (fail)**

`apps/web/tests/e2e/dashboard-scope.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("đổi phạm vi Toàn công ty → Chi nhánh HCM: KPI, danh sách, lưới đổi theo và giữ khi tải lại", async ({ page }) => {
  const db = seedNow();
  const hcmSiteIds = new Set(db.sites.filter((s) => s.branchId === IDS.branches.hcm).map((s) => s.id));
  const hcmEmployees = db.employees.filter((e) => e.branchId === IDS.branches.hcm).length;
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("4");

  await page.getByRole("combobox", { name: "Phạm vi dữ liệu" }).click();
  await page.getByRole("option", { name: "Chi nhánh TP. Hồ Chí Minh" }).click();
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("2");
  await page.reload();
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("2");

  await page.goto("/nhan-su");
  await expect(page.getByText(`${hcmEmployees} kết quả`)).toBeVisible();
  await page.goto("/tuan-tra");
  await expect(page.getByRole("table")).toHaveCount(hcmSiteIds.size);
});

test("chỉ huy chỉ thấy số liệu mục tiêu mình", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tong-quan");
  await expect(page.getByTestId("kpi-pending-reports")).toContainText("0");
  await expect(page.getByRole("img", { name: /Tuân thủ tuần tra hôm qua theo mục tiêu/ })).toBeVisible();
  await expect(page.getByRole("table", { name: "Tuân thủ theo mục tiêu" }).getByRole("row")).toHaveCount(2);
});
```
Ghi chú: s-01 đã duyệt nên chỉ huy s-01 có 0 báo cáo chờ duyệt.

- [ ] **Step 6: Cài đặt biểu đồ và trang**

`apps/web/src/app/(admin)/tong-quan/compliance-chart.tsx`:
```tsx
"use client";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { formatPercent } from "@/lib/domain/format";

export function ComplianceChart({ data }: { data: { name: string; compliance: number | null }[] }) {
  const rows = data.map((d) => ({ name: d.name.replace(" (demo)", ""), value: d.compliance ?? 0, label: formatPercent(d.compliance) }));
  return (
    <div>
      <div role="img" aria-label="Tuân thủ tuần tra hôm qua theo mục tiêu" style={{ height: Math.max(160, rows.length * 44) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 48, top: 4, bottom: 4 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} stroke="var(--muted-foreground)" fontSize={12} />
            <YAxis type="category" dataKey="name" width={150} stroke="var(--muted-foreground)" fontSize={12} />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="label" position="right" fill="var(--foreground)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only" aria-label="Tuân thủ theo mục tiêu">
        <thead><tr><th>Mục tiêu</th><th>Tuân thủ</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.name}><td>{d.name}</td><td>{formatPercent(d.compliance)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
```

`apps/web/src/app/(admin)/tong-quan/page.tsx`:
```tsx
import Link from "next/link";
import { FileClock, Gauge, ShieldAlert, Siren, CircleX } from "lucide-react";
import { ExceptionList } from "@/components/patrol/exception-list";
import { KpiCard } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { dashboardData } from "@/lib/data/dashboard";
import { formatDate, formatNumber, formatPercent } from "@/lib/domain/format";
import { CERT_STATUS_META } from "../nhan-su/status-meta";
import { ComplianceChart } from "./compliance-chart";

export const metadata = { title: "Tổng quan" };

export default async function DashboardPage() {
  const ctx = await getCtx("dashboard.read");
  const d = dashboardData(ctx);
  const diff = d.today.compliancePct !== null && d.yesterday.compliancePct !== null ? Math.round((d.today.compliancePct - d.yesterday.compliancePct) * 10) / 10 : null;
  const kpis = [
    { id: "compliance", label: "Tuân thủ tuần tra hôm nay", value: formatPercent(d.today.compliancePct), icon: Gauge, href: "/tuan-tra",
      delta: diff === null ? undefined : { value: `${diff > 0 ? "+" : ""}${formatNumber(diff)} điểm`, direction: diff > 0 ? "up" as const : diff < 0 ? "down" as const : "flat" as const, good: diff >= 0 } },
    { id: "missed", label: "Ô bỏ sót hôm nay", value: formatNumber(d.today.missed), icon: CircleX, href: "/tuan-tra" },
    { id: "incidents", label: "Sự cố đang mở", value: formatNumber(d.openIncidents), icon: Siren, href: "/su-co" },
    { id: "certs", label: "Chứng chỉ NVBV sắp/đã hết hạn", value: formatNumber(d.certExpiring + d.certExpired), icon: ShieldAlert, href: "/nhan-su?f.certStatus=expiring,expired" },
    { id: "pending-reports", label: "Báo cáo ngày chờ duyệt", value: formatNumber(d.pendingReports), icon: FileClock, href: "/bao-cao-ngay" },
  ];
  return (
    <>
      <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => <div key={k.id} data-testid={`kpi-${k.id}`}><KpiCard label={k.label} value={k.value} icon={k.icon} href={k.href} delta={k.delta} /></div>)}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <SectionCard title="Tuân thủ tuần tra hôm qua theo mục tiêu"><ComplianceChart data={d.bySite} /></SectionCard>
        <SectionCard title="Ngoại lệ hôm nay"><ExceptionList items={d.exceptions} hrefFor={(id) => `/tuan-tra?o=${encodeURIComponent(id)}`} /></SectionCard>
      </div>
      <SectionCard title="Chứng chỉ nghiệp vụ bảo vệ cần gia hạn">
        {d.expiringList.length === 0 ? <p className="text-sm text-muted-foreground">Không có chứng chỉ sắp hết hạn.</p> : (
          <ul className="divide-y">{d.expiringList.map((e) => { const m = CERT_STATUS_META[e.status]; return (
            <li key={e.employeeId} className="flex items-center justify-between gap-2 py-2 text-sm">
              <Link className="hover:underline" href={`/nhan-su/${e.employeeId}?tab=dao-tao`}>{e.name} <span className="font-mono text-xs text-muted-foreground">{e.code}</span></Link>
              <span className="flex items-center gap-2"><span className="text-muted-foreground">{e.expiry ? formatDate(e.expiry) : ""}</span><StatusChip size="sm" tone={m.tone} icon={m.icon} label={m.label} /></span>
            </li>); })}</ul>
        )}
      </SectionCard>
    </>
  );
}
```

- [ ] **Step 7: Chạy E2E dashboard + shell (1a) → PASS.** `corepack pnpm e2e --project=desktop tests/e2e/dashboard-scope.spec.ts tests/e2e/shell.spec.ts`

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(tong-quan): KPI theo phạm vi, tuân thủ theo mục tiêu, ngoại lệ và chứng chỉ cần gia hạn

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Báo cáo ngày – danh sách, xem, duyệt, tạo/thu hồi link gửi khách hàng

**Files:**
- Create: `apps/web/src/lib/data/reports.ts`
- Create: `apps/web/src/lib/domain/report-schema.ts`
- Modify: `apps/web/src/lib/domain/form-schemas.ts` (thêm `approveReport`, `reportLink`)
- Create: `apps/web/src/components/reports/daily-report-view.tsx`, `print-button.tsx`
- Create: `apps/web/src/app/(admin)/bao-cao-ngay/page.tsx`, `report-table.tsx`, `actions.ts`, `[id]/page.tsx`, `[id]/report-actions.tsx`
- Test: `apps/web/tests/unit/reports-data.test.ts`, `apps/web/tests/e2e/daily-report.spec.ts`

**Interfaces:**
- Consumes: `buildSiteBoard`, `submissionIndex` (Task 8), `PatrolGrid`, `PatrolLegend`, `PatrolKpiRow` (Task 9), `sha256Hex` (1a Task 6), `COMPANY` (Task 6), `DataTable`, `FormDialog`, `SchemaForm`, `ConfirmDialog`, `StatusChip`.
- Produces:
  ```ts
  export const REPORT_STATUS_LABEL: Record<DailyReport["status"], string>; // draft "Chờ duyệt", approved "Đã duyệt", sent "Đã gửi KH"
  // report-schema.ts (không import node:crypto → dùng được phía client): approveReportSchema { note }, reportLinkSchema { contactId }
  export interface DailyReportData {
    report: DailyReport; site: Site; customer: Customer; project: Project; board: SiteBoard;
    incidents: Incident[]; photos: { url: string; caption: string }[]; guards: { name: string; role: "Bảo vệ" | "Chỉ huy" }[]; approvedByName: string | null;
  }
  export interface ReportRow { id: ID; siteId: ID; siteName: string; customerName: string; reportDate: ISODate; status: DailyReport["status"]; compliancePct: number | null; missed: number; incidents: number }
  export interface LinkRow { id: ID; contactName: string; expiresAt: ISODateTime; state: "active" | "expired" | "revoked" }
  export function ensureDailyReports(db: Db, date: ISODate, now: Date, siteIds: ID[]): void; // tạo bản nháp cho ngày đã qua nếu chưa có
  export function buildDailyReportData(db: Db, report: DailyReport, now: Date): DailyReportData; // không kiểm quyền – dùng cho /r/[token] (1c)
  export function listDailyReports(ctx: Ctx, filter: { date: ISODate }): ReportRow[];
  export function getDailyReport(ctx: Ctx, id: ID): { data: DailyReportData; links: LinkRow[]; contacts: { value: ID; label: string }[]; can: { approve: boolean } };
  export function approveDailyReport(ctx: Ctx, id: ID, raw: unknown): ActionResult;
  export function createReportLink(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ token: string; path: string; expiresAt: ISODateTime }>;
  export function revokeReportLink(ctx: Ctx, reportId: ID, linkId: ID): ActionResult;
  export function resolveAccessToken(db: Db, token: string, now: Date): { link: AccessLink; report: DailyReport } | null; // null khi sai/hết hạn/thu hồi/chưa duyệt
  ```
  `DailyReportView({ data, variant, linkExpiresAt? }: { data: DailyReportData; variant: "admin" | "client"; linkExpiresAt?: string })` – thứ tự spec 6.5: Header → KPI → Lưới tuần tra → Sự cố → Ảnh tiêu biểu → Bảo vệ trực ca → Ghi chú chỉ huy + Đã duyệt bởi/lúc → Tải PDF.

- [ ] **Step 1: Viết unit test (fail)**

`apps/web/tests/unit/reports-data.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { approveDailyReport, createReportLink, getDailyReport, listDailyReports, resolveAccessToken, revokeReportLink } from "@/lib/data/reports";
import { DEMO_NOW, DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const Y = "2026-12-09";
const reportOf = (siteId: string) => getDb().dailyReports.find((r) => r.siteId === siteId && r.reportDate === Y)!;

describe("báo cáo ngày", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("quản lý HN thấy 3 báo cáo hôm qua, số liệu khớp lưới", () => {
    const rows = listDailyReports(ctxFor(IDS.users.managerHn), { date: Y });
    expect(rows.map((r) => r.siteId)).toEqual([IDS.sites.s1, IDS.sites.s2, IDS.sites.s3]);
    const d = getDailyReport(ctxFor(IDS.users.managerHn), rows[1]!.id);
    expect(rows[1]!.compliancePct).toBe(d.data.board.summary.compliancePct);
  });
  it("ngày đã qua chưa có báo cáo thì tự tạo bản nháp", () => {
    const rows = listDailyReports(ctxFor(IDS.users.admin), { date: "2026-12-08" });
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.status === "draft")).toBe(true);
  });
  it("duyệt: chỉ người có report.approve; ghi người duyệt, ghi chú, audit", () => {
    const r = reportOf(IDS.sites.s2);
    expect(() => approveDailyReport(ctxFor(IDS.users.commanderS1), r.id, { note: "" })).toThrow(ForbiddenError);
    expect(approveDailyReport(ctxFor(IDS.users.managerHn), r.id, { note: "Ca đêm ổn định." }).ok).toBe(true);
    const d = getDailyReport(ctxFor(IDS.users.managerHn), r.id);
    expect(d.data.report.status).toBe("approved");
    expect(d.data.approvedByName).toBe("Quản lý CN Hà Nội");
    expect(d.data.report.commanderNote).toBe("Ca đêm ổn định.");
  });
  it("không tạo link cho báo cáo chưa duyệt; tạo link sau duyệt → token mở được, lưu hash", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    expect(createReportLink(ctx, r.id, { contactId: "cc-01" }).ok).toBe(false);
    approveDailyReport(ctx, r.id, { note: "" });
    const res = createReportLink(ctx, r.id, { contactId: "cc-01" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.path).toMatch(/^\/r\/[A-Za-z0-9_-]{32}$/);
    expect(JSON.stringify(getDb().accessLinks)).not.toContain(res.data.token);
    expect(resolveAccessToken(getDb(), res.data.token, new Date(DEMO_NOW))?.report.id).toBe(r.id);
    expect(getDailyReport(ctx, r.id).data.report.status).toBe("sent");
  });
  it("người nhận phải là liên hệ của đúng khách hàng", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s2);
    approveDailyReport(ctx, r.id, { note: "" });
    const res = createReportLink(ctx, r.id, { contactId: "cc-03" });
    expect(!res.ok && res.fieldErrors?.contactId).toBe("Người nhận không thuộc khách hàng của mục tiêu này");
  });
  it("token seed: còn hiệu lực mở được; thu hồi/hết hạn/sai trả null", () => {
    const now = new Date(DEMO_NOW);
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s1Yesterday, now)?.link.siteId).toBe(IDS.sites.s1);
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s3Revoked, now)).toBeNull();
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s2Expired, now)).toBeNull();
    expect(resolveAccessToken(getDb(), "khong-ton-tai", now)).toBeNull();
  });
  it("thu hồi link làm token mất hiệu lực", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const r = reportOf(IDS.sites.s1);
    const link = getDb().accessLinks.find((l) => l.siteId === IDS.sites.s1)!;
    expect(revokeReportLink(ctx, r.id, link.id).ok).toBe(true);
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.s1Yesterday, new Date(DEMO_NOW))).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `report-schema.ts` và `reports.ts`**

`apps/web/src/lib/domain/report-schema.ts`:
```ts
import { z } from "zod";

export const approveReportSchema = z.object({ note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").transform((v) => v || null) });
export const reportLinkSchema = z.object({ contactId: z.string().min(1, "Chọn người nhận") });
```
Thêm vào `form-schemas.ts`: `import { approveReportSchema, reportLinkSchema } from "./report-schema";` và khóa `approveReport: approveReportSchema, reportLink: reportLinkSchema`.

`apps/web/src/lib/data/reports.ts`:
```ts
import { randomBytes } from "node:crypto";
import { formatTime } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { approveReportSchema, reportLinkSchema } from "@/lib/domain/report-schema";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AccessLink, Customer, DailyReport, ID, ISODate, ISODateTime, Incident, Project, Site } from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { buildSiteBoard, submissionIndex, type BoardCell, type SiteBoard } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const REPORT_STATUS_LABEL: Record<DailyReport["status"], string> = { draft: "Chờ duyệt", approved: "Đã duyệt", sent: "Đã gửi KH" };
const LINK_DAYS = 7;

export interface DailyReportData {
  report: DailyReport; site: Site; customer: Customer; project: Project; board: SiteBoard;
  incidents: Incident[]; photos: { url: string; caption: string }[]; guards: { name: string; role: "Bảo vệ" | "Chỉ huy" }[]; approvedByName: string | null;
}
export interface ReportRow { id: ID; siteId: ID; siteName: string; customerName: string; reportDate: ISODate; status: DailyReport["status"]; compliancePct: number | null; missed: number; incidents: number }
export interface LinkRow { id: ID; contactName: string; expiresAt: ISODateTime; state: "active" | "expired" | "revoked" }

export function ensureDailyReports(db: Db, date: ISODate, now: Date, siteIds: ID[]): void {
  if (date >= toVnDate(now)) return;
  for (const siteId of siteIds) {
    if (db.dailyReports.some((r) => r.siteId === siteId && r.reportDate === date)) continue;
    const ps = db.projectSites.find((x) => x.siteId === siteId && x.toDate === null);
    if (!ps) continue;
    db.dailyReports.push({ id: nextId("dr"), siteId, projectId: ps.projectId, reportDate: date, status: "draft", approvedBy: null, approvedAt: null, commanderNote: null });
  }
}

export function buildDailyReportData(db: Db, report: DailyReport, now: Date): DailyReportData {
  const subsIdx = submissionIndex(db);
  const board = buildSiteBoard(db, report.siteId, report.reportDate, now, subsIdx);
  const cells = board.rows.flatMap((r) => r.cells.filter((c): c is BoardCell => c !== null).map((c) => ({ c, point: r.point })));
  const subs = cells.map(({ c, point }) => ({ sub: subsIdx.get(c.slotId), point })).filter((x) => x.sub);
  const site = db.sites.find((s) => s.id === report.siteId)!;
  const subIds = new Set(subs.map((x) => x.sub!.id));
  const photos = [...subs].sort((a, b) => Number(b.sub!.overallResult === "unsafe") - Number(a.sub!.overallResult === "unsafe")).slice(0, 6)
    .map(({ sub, point }) => ({ url: sub!.photoUrls[0]!, caption: `${point.name} · ${formatTime(sub!.capturedAtDevice)}` }));
  return {
    report, site, customer: db.customers.find((c) => c.id === site.customerId)!, project: db.projects.find((p) => p.id === report.projectId)!, board,
    incidents: db.incidents.filter((i) => i.siteId === report.siteId && ((i.submissionId && subIds.has(i.submissionId)) || toVnDate(new Date(i.occurredAt)) === report.reportDate)),
    photos,
    guards: db.assignments.filter((a) => a.siteId === report.siteId && a.endDate === null)
      .map((a) => ({ name: db.employees.find((e) => e.id === a.employeeId)!.fullName, role: a.assignmentRole === "commander" ? "Chỉ huy" as const : "Bảo vệ" as const }))
      .sort((a, b) => (a.role === b.role ? 0 : a.role === "Chỉ huy" ? -1 : 1)),
    approvedByName: report.approvedBy ? db.users.find((u) => u.id === report.approvedBy)?.displayName ?? null : null,
  };
}

function findReport(ctx: Ctx, id: ID): DailyReport {
  const r = ctx.db.dailyReports.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy báo cáo.");
  assertSiteInScope(ctx, r.siteId);
  return r;
}

export function listDailyReports(ctx: Ctx, filter: { date: ISODate }): ReportRow[] {
  requirePerm(ctx, "report.read");
  const { db } = ctx;
  const sites = sitesInScope(db, ctx.scope);
  ensureDailyReports(db, filter.date, ctx.now, sites.map((s) => s.id));
  return sites.flatMap((s) => {
    const r = db.dailyReports.find((x) => x.siteId === s.id && x.reportDate === filter.date);
    if (!r) return [];
    const data = buildDailyReportData(db, r, ctx.now);
    return [{ id: r.id, siteId: s.id, siteName: s.name, customerName: data.customer.name, reportDate: r.reportDate, status: r.status, compliancePct: data.board.summary.compliancePct, missed: data.board.summary.missed, incidents: data.incidents.length }];
  });
}

function linkState(l: AccessLink, now: Date): LinkRow["state"] {
  if (l.revokedAt) return "revoked";
  return Date.parse(l.expiresAt) <= now.getTime() ? "expired" : "active";
}

export function getDailyReport(ctx: Ctx, id: ID) {
  requirePerm(ctx, "report.read");
  const r = findReport(ctx, id);
  const { db } = ctx;
  const data = buildDailyReportData(db, r, ctx.now);
  return {
    data,
    links: db.accessLinks.filter((l) => l.siteId === r.siteId && l.reportDate === r.reportDate).map((l) => ({ id: l.id, contactName: db.contacts.find((c) => c.id === l.customerContactId)?.fullName ?? "", expiresAt: l.expiresAt, state: linkState(l, ctx.now) })),
    contacts: db.contacts.filter((c) => c.customerId === data.customer.id && c.receiveDailyReport).map((c) => ({ value: c.id, label: `${c.fullName} – ${c.email}` })),
    can: { approve: can(ctx.user, "report.approve") },
  };
}

export function approveDailyReport(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "report.approve");
  const r = findReport(ctx, id);
  if (r.status !== "draft") return { ok: false, error: "Báo cáo đã được duyệt trước đó." };
  const parsed = approveReportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  Object.assign(r, { status: "approved", approvedBy: ctx.user.id, approvedAt: toIsoVn(ctx.now), commanderNote: parsed.data.note ?? r.commanderNote });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "daily_report.approve", entityType: "daily_report", entityId: id, summary: "Duyệt báo cáo ngày", before: { status: "draft" }, after: { status: "approved", note: parsed.data.note } });
  return { ok: true, data: undefined };
}

export function createReportLink(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ token: string; path: string; expiresAt: ISODateTime }> {
  requirePerm(ctx, "report.approve");
  const r = findReport(ctx, id);
  if (r.status === "draft") return { ok: false, error: "Duyệt báo cáo trước khi gửi cho khách hàng." };
  const parsed = reportLinkSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const site = db.sites.find((s) => s.id === r.siteId)!;
  const contact = db.contacts.find((c) => c.id === parsed.data.contactId);
  if (!contact || contact.customerId !== site.customerId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { contactId: "Người nhận không thuộc khách hàng của mục tiêu này" } };
  const token = randomBytes(24).toString("base64url");
  const expiresAt = toIsoVn(new Date(ctx.now.getTime() + LINK_DAYS * 86_400_000));
  db.accessLinks.push({ id: nextId("al"), tokenHash: sha256Hex(token), purpose: "daily_report", customerContactId: contact.id, projectId: r.projectId, siteId: r.siteId, reportDate: r.reportDate, expiresAt, revokedAt: null });
  r.status = "sent";
  recordAudit(db, { userId: ctx.user.id, action: "access_link.create", entityType: "daily_report", entityId: id, summary: `Tạo link gửi ${contact.fullName}, hiệu lực ${LINK_DAYS} ngày`, before: null, after: { contactId: contact.id, expiresAt } });
  return { ok: true, data: { token, path: `/r/${token}`, expiresAt } };
}

export function revokeReportLink(ctx: Ctx, reportId: ID, linkId: ID): ActionResult {
  requirePerm(ctx, "report.approve");
  const r = findReport(ctx, reportId);
  const l = ctx.db.accessLinks.find((x) => x.id === linkId && x.siteId === r.siteId && x.reportDate === r.reportDate);
  if (!l) throw new NotFoundError("Không tìm thấy link.");
  if (l.revokedAt) return { ok: true, data: undefined };
  l.revokedAt = toIsoVn(ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "access_link.revoke", entityType: "daily_report", entityId: reportId, summary: "Thu hồi link gửi khách hàng", before: { revokedAt: null }, after: { revokedAt: l.revokedAt } });
  return { ok: true, data: undefined };
}

export function resolveAccessToken(db: Db, token: string, now: Date): { link: AccessLink; report: DailyReport } | null {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  const hash = sha256Hex(token);
  const link = db.accessLinks.find((l) => l.tokenHash === hash);
  if (!link || link.revokedAt || Date.parse(link.expiresAt) <= now.getTime()) return null;
  const report = db.dailyReports.find((r) => r.siteId === link.siteId && r.reportDate === link.reportDate);
  if (!report || report.status === "draft") return null;
  return { link, report };
}
```
Lưu ý: `DEMO_TOKENS.*` (ví dụ `demo-s1-hom-qua-7f3a9c2e5b1d4a6f`) gồm chữ thường, số và `-`, dài 32 ký tự – khớp regex trong `resolveAccessToken`.

- [ ] **Step 4: Chạy unit test → PASS.**

- [ ] **Step 5: Component xem báo cáo (dùng chung web + trang KH)**

`apps/web/src/components/reports/print-button.tsx`:
```tsx
"use client";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Tải PDF" }: { label?: string }) {
  return <Button variant="outline" className="no-print" onClick={() => window.print()}><Download aria-hidden className="size-4" />{label}</Button>;
}
```

`apps/web/src/components/reports/daily-report-view.tsx`:
```tsx
import { CircleCheck, Clock, ShieldCheck } from "lucide-react";
import { PatrolGrid, PatrolLegend } from "@/components/patrol/patrol-grid";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import { StatusChip } from "@/components/patterns/status-chip";
import { COMPANY } from "@/lib/domain/company";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { DailyReportData } from "@/lib/data/reports";
import { PrintButton } from "./print-button";

const SEVERITY = { low: "Thấp", medium: "Trung bình", high: "Cao" } as const;
const INCIDENT_STATUS = { open: "Đang mở", in_progress: "Đang xử lý", resolved: "Đã xử lý" } as const;

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-3 break-inside-avoid rounded-xl border bg-card p-4 print:border-0 print:p-0"><h2 className="text-base font-semibold">{title}</h2>{children}</section>;
}

export function DailyReportView({ data, variant, linkExpiresAt }: { data: DailyReportData; variant: "admin" | "client"; linkExpiresAt?: string }) {
  const r = data.report;
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-4 print:border-0 print:p-0">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-10 place-items-center rounded-lg bg-sidebar text-sidebar-primary"><ShieldCheck className="size-5" /></span>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
            <h1 className="text-xl font-semibold">Báo cáo hoạt động ngày {formatDate(r.reportDate)}</h1>
            <p className="text-sm text-muted-foreground">{data.customer.name} · {data.site.name}</p>
            {linkExpiresAt && <p className="text-xs text-muted-foreground">Link xem báo cáo hiệu lực đến {formatDateTime(linkExpiresAt)}</p>}
          </div>
        </div>
        <PrintButton />
      </header>
      <Part title="Tổng hợp tuần tra"><PatrolKpiRow summary={data.board.summary} /></Part>
      <Part title="Lưới tuần tra"><PatrolGrid board={data.board} variant="client" /><PatrolLegend /></Part>
      <Part title="Sự cố">
        {data.incidents.length === 0 ? <p className="text-sm text-muted-foreground">Không có sự cố trong ngày.</p> : (
          <ul className="divide-y text-sm">{data.incidents.map((i) => (
            <li key={i.id} className="py-2"><p className="font-medium">{i.incidentType} · {formatDateTime(i.occurredAt)}</p><p>{i.description}</p>
              <p className="text-xs text-muted-foreground">Mức độ: {SEVERITY[i.severity]} · {INCIDENT_STATUS[i.status]}</p></li>
          ))}</ul>
        )}
      </Part>
      <Part title="Ảnh tiêu biểu">
        {data.photos.length === 0 ? <p className="text-sm text-muted-foreground">Không có ảnh.</p> : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{data.photos.map((p, i) => (
            <li key={i}><figure>
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL từ kho giả */}
              <img src={p.url} alt={`Ảnh tuần tra ${p.caption}`} className="aspect-[4/3] w-full rounded-md border object-cover" />
              <figcaption className="mt-1 text-xs text-muted-foreground">{p.caption}</figcaption></figure></li>
          ))}</ul>
        )}
      </Part>
      <Part title="Bảo vệ trực tại mục tiêu">
        <ul className="grid gap-1 text-sm sm:grid-cols-2">{data.guards.map((g, i) => <li key={i}>{g.name} <span className="text-muted-foreground">– {g.role}</span></li>)}</ul>
        {variant === "admin" && <p className="text-xs text-muted-foreground">Giờ vào/ra ca có khi triển khai chấm công (đợt 3).</p>}
      </Part>
      <Part title="Ghi chú của chỉ huy và phê duyệt">
        <p className="text-sm">{r.commanderNote ?? <span className="text-muted-foreground">Không có ghi chú.</span>}</p>
        {data.approvedByName && r.approvedAt
          ? <StatusChip tone="on-time" icon={CircleCheck} label={`Đã duyệt bởi ${data.approvedByName} lúc ${formatDateTime(r.approvedAt)}`} />
          : <StatusChip tone="upcoming" icon={Clock} label="Chưa duyệt" />}
      </Part>
    </div>
  );
}
```

- [ ] **Step 6: Viết E2E (fail)**

`apps/web/tests/e2e/daily-report.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("quản lý duyệt báo cáo s-02 → tạo link gửi KH → thu hồi", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-ngay");
  await expect(page.getByLabel("Ngày")).toHaveValue("2026-12-09");
  const row = page.getByRole("row", { name: /An Phú Riverside/ });
  await expect(row.getByText("Chờ duyệt")).toBeVisible();
  await row.getByRole("link", { name: "An Phú Riverside (demo)" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Báo cáo hoạt động ngày 09/12/2026" })).toBeVisible();
  await page.getByRole("button", { name: "Duyệt báo cáo" }).click();
  await page.getByRole("dialog").getByLabel("Ghi chú của chỉ huy").fill("Ca đêm ổn định, không phát sinh sự cố.");
  await page.getByRole("dialog").getByRole("button", { name: "Xác nhận duyệt" }).click();
  await expect(page.getByText(/Đã duyệt bởi Quản lý CN Hà Nội lúc 10\/12\/2026 21:30/)).toBeVisible();
  await expect(page.getByText("Ca đêm ổn định, không phát sinh sự cố.")).toBeVisible();

  await page.getByRole("button", { name: "Tạo link gửi KH" }).click();
  await page.getByRole("dialog").getByLabel("Người nhận").selectOption({ index: 1 });
  await page.getByRole("dialog").getByRole("button", { name: "Tạo link" }).click();
  const url = page.getByTestId("link-moi");
  await expect(url).toHaveText(/\/r\/[A-Za-z0-9_-]{32}$/);
  await page.keyboard.press("Escape");
  const links = page.locator("#link-gui-kh");
  await expect(links.getByText("Còn hiệu lực")).toBeVisible();

  await links.getByRole("button", { name: "Thu hồi" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi link" }).click();
  await expect(links.getByText("Đã thu hồi")).toBeVisible();
});

test("chỉ huy xem được báo cáo mục tiêu mình nhưng không có nút duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/bao-cao-ngay");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("link", { name: "An Phú Tower (demo)" }).click();
  await expect(page.getByText(/Đã duyệt bởi Quản lý CN Hà Nội/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Duyệt báo cáo" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tạo link gửi KH" })).toHaveCount(0);
});
```

- [ ] **Step 7: Cài đặt trang, bảng, action**

`apps/web/src/app/(admin)/bao-cao-ngay/actions.ts`:
```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { approveDailyReport, createReportLink, revokeReportLink } from "@/lib/data/reports";

const refresh = (id: string) => { revalidatePath("/bao-cao-ngay"); revalidatePath(`/bao-cao-ngay/${id}`); };

export async function approveReportAction(reportId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => approveDailyReport(ctx, reportId, values));
  if (res.ok) refresh(reportId);
  return res;
}
export async function createReportLinkAction(reportId: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => createReportLink(ctx, reportId, values));
  if (res.ok) refresh(reportId);
  return res;
}
export async function revokeReportLinkAction(reportId: string, linkId: string) {
  const res = await withCtx((ctx) => revokeReportLink(ctx, reportId, linkId));
  if (res.ok) refresh(reportId);
  return res;
}
```

`apps/web/src/app/(admin)/bao-cao-ngay/report-table.tsx`:
```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { CircleCheck, Clock, Send } from "lucide-react";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { Tone } from "@/components/patterns/status-config";
import type { ReportRow } from "@/lib/data/reports";
import { formatDate, formatPercent } from "@/lib/domain/format";

const STATUS: Record<ReportRow["status"], { label: string; tone: Tone; icon: typeof Clock }> = {
  draft: { label: "Chờ duyệt", tone: "late", icon: Clock }, approved: { label: "Đã duyệt", tone: "on-time", icon: CircleCheck }, sent: { label: "Đã gửi KH", tone: "pending-sync", icon: Send },
};
const columns: ColumnDef<ReportRow, unknown>[] = [
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row }) => <Link className="font-medium hover:underline" href={`/bao-cao-ngay/${row.original.id}`}>{row.original.siteName}</Link> },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" } },
  { accessorKey: "reportDate", header: "Ngày", meta: { label: "Ngày" }, cell: ({ getValue }) => formatDate(String(getValue())) },
  { accessorKey: "compliancePct", header: "Tuân thủ", meta: { label: "Tuân thủ" }, cell: ({ getValue }) => <span className="tabular">{formatPercent(getValue() as number | null)}</span> },
  { accessorKey: "missed", header: "Bỏ sót", meta: { label: "Bỏ sót" }, cell: ({ getValue }) => <span className="tabular">{String(getValue())}</span> },
  { accessorKey: "incidents", header: "Sự cố", meta: { label: "Sự cố" }, cell: ({ getValue }) => <span className="tabular">{String(getValue())}</span> },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => { const s = STATUS[row.original.status]; return <StatusChip size="sm" tone={s.tone} icon={s.icon} label={s.label} />; } },
];

export function ReportTable({ rows }: { rows: ReportRow[] }) {
  return <DataTable<ReportRow> tableId="bao-cao-ngay" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.siteName} ${r.customerName}`} searchPlaceholder="Tìm mục tiêu, khách hàng"
    facets={[{ columnId: "status", title: "Trạng thái", options: (Object.keys(STATUS) as ReportRow["status"][]).map((s) => ({ value: s, label: STATUS[s].label })) }]} />;
}
```

`apps/web/src/app/(admin)/bao-cao-ngay/page.tsx`:
```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { UrlDate } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { listDailyReports } from "@/lib/data/reports";
import { addDays, toVnDate } from "@/lib/domain/time";
import { ReportTable } from "./report-table";

export const metadata = { title: "Báo cáo ngày" };

export default async function DailyReportsPage({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { ngay } = await searchParams;
  const ctx = await getCtx("report.read");
  const date = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) ? ngay : addDays(toVnDate(ctx.now), -1);
  return (
    <>
      <PageHeader title="Báo cáo ngày" description="Mỗi mục tiêu một báo cáo cho ngày đã khép lại. Duyệt rồi gửi link cho khách hàng." />
      <UrlDate param="ngay" label="Ngày" value={date} />
      <ReportTable rows={listDailyReports(ctx, { date })} />
    </>
  );
}
```

`apps/web/src/app/(admin)/bao-cao-ngay/[id]/report-actions.tsx`:
```tsx
"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, Clock, Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { StatusChip } from "@/components/patterns/status-chip";
import { formatDateTime } from "@/lib/domain/format";
import type { LinkRow } from "@/lib/data/reports";
import { approveReportAction, createReportLinkAction, revokeReportLinkAction } from "../actions";

export function ApproveButton({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><CircleCheck aria-hidden className="size-4" />Duyệt báo cáo</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Duyệt báo cáo ngày</DialogTitle><DialogDescription>Sau khi duyệt, báo cáo có thể gửi cho khách hàng. Số liệu tuần tra lấy tự động, không sửa tay.</DialogDescription></DialogHeader>
        <Field label="Ghi chú của chỉ huy" htmlFor="ghi-chu" hint="Không bắt buộc. Khách hàng sẽ thấy ghi chú này." error={error}>
          <Textarea id="ghi-chu" rows={3} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error ? true : undefined} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={pending} onClick={() => start(async () => {
            const res = await approveReportAction(reportId, { note });
            if (!res.ok) { setError(res.fieldErrors?.note ?? res.error); return; }
            toast.success("Đã duyệt báo cáo"); setOpen(false); router.refresh();
          })}>Xác nhận duyệt</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CreateLinkButton({ reportId, contacts }: { reportId: string; contacts: { value: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [contactId, setContactId] = useState("");
  const [error, setError] = useState<string>();
  const [url, setUrl] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setUrl(undefined); setContactId(""); setError(undefined); router.refresh(); } }}>
      <DialogTrigger asChild><Button variant="outline"><Link2 aria-hidden className="size-4" />Tạo link gửi KH</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Tạo link gửi khách hàng</DialogTitle><DialogDescription>Link chỉ mở được báo cáo này, hiệu lực 7 ngày, thu hồi được bất cứ lúc nào.</DialogDescription></DialogHeader>
        {url ? (
          <div className="space-y-2">
            <p className="text-sm">Sao chép link và gửi cho khách hàng. Link chỉ hiện một lần.</p>
            <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-2"><code data-testid="link-moi" className="min-w-0 flex-1 truncate text-xs">{url}</code>
              <Button size="sm" variant="ghost" aria-label="Sao chép link" onClick={() => { void navigator.clipboard?.writeText(url); toast.success("Đã sao chép link"); }}><Copy aria-hidden className="size-4" /></Button></div>
          </div>
        ) : (
          <>
            <Field label="Người nhận" htmlFor="nguoi-nhan" required error={error}>
              <select id="nguoi-nhan" className={selectClass} value={contactId} onChange={(e) => setContactId(e.target.value)} aria-invalid={error ? true : undefined}>
                <option value="">Chọn…</option>{contacts.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
              <Button disabled={pending} onClick={() => start(async () => {
                const res = await createReportLinkAction(reportId, { contactId });
                if (!res.ok) { setError(res.fieldErrors?.contactId ?? res.error); return; }
                setUrl(`${window.location.origin}${res.data.path}`);
              })}>Tạo link</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const STATE = { active: { label: "Còn hiệu lực", tone: "on-time" as const, icon: CircleCheck }, expired: { label: "Hết hạn", tone: "upcoming" as const, icon: Clock }, revoked: { label: "Đã thu hồi", tone: "missed" as const, icon: CircleX } };

export function LinkList({ reportId, links, canManage }: { reportId: string; links: LinkRow[]; canManage: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  if (!links.length) return <p className="text-sm text-muted-foreground">Chưa gửi link nào.</p>;
  return (
    <ul className="divide-y text-sm">
      {links.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{l.contactName}<span className="block text-xs text-muted-foreground">Hết hạn {formatDateTime(l.expiresAt)}</span></span>
          <span className="flex items-center gap-2">
            <StatusChip size="sm" tone={STATE[l.state].tone} icon={STATE[l.state].icon} label={STATE[l.state].label} />
            {canManage && l.state === "active" && (
              <ConfirmDialog trigger={<Button variant="ghost" size="sm">Thu hồi</Button>} title="Thu hồi link?" destructive confirmLabel="Thu hồi link"
                description="Khách hàng mở link sẽ thấy “Link không còn hiệu lực”. Không hoàn tác được; cần gửi link mới nếu muốn khách xem lại."
                onConfirm={() => start(async () => { const res = await revokeReportLinkAction(reportId, l.id); if (res.ok) { toast.success("Đã thu hồi link"); router.refresh(); } else toast.error(res.error); })} />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
```

`apps/web/src/app/(admin)/bao-cao-ngay/[id]/page.tsx`:
```tsx
import { SectionCard } from "@/components/patterns/section-card";
import { DailyReportView } from "@/components/reports/daily-report-view";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getDailyReport } from "@/lib/data/reports";
import { ApproveButton, CreateLinkButton, LinkList } from "./report-actions";

export const metadata = { title: "Báo cáo ngày" };

export default async function DailyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("report.read");
  const r = guardPage(() => getDailyReport(ctx, id));
  const status = r.data.report.status;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <DailyReportView data={r.data} variant="admin" />
      <aside className="no-print space-y-4 xl:sticky xl:top-20 xl:self-start" aria-label="Duyệt và gửi">
        {r.can.approve && (
          <SectionCard title="Duyệt và gửi">
            <div className="flex flex-wrap gap-2">
              {status === "draft" ? <ApproveButton reportId={id} /> : <CreateLinkButton reportId={id} contacts={r.contacts} />}
            </div>
          </SectionCard>
        )}
        <SectionCard id="link-gui-kh" title="Link đã gửi khách hàng"><LinkList reportId={id} links={r.links} canManage={r.can.approve} /></SectionCard>
      </aside>
    </div>
  );
}
```
Ghi chú: trang chi tiết dùng `<h1>` của `DailyReportView` nên không thêm `PageHeader`.

- [ ] **Step 8: Chạy unit + E2E → PASS.** `corepack pnpm test tests/unit/reports-data.test.ts && corepack pnpm e2e --project=desktop tests/e2e/daily-report.spec.ts`

- [ ] **Step 9: Commit**

```bash
git add apps/web
git commit -m "feat(bao-cao-ngay): danh sách, xem báo cáo, duyệt, tạo và thu hồi link gửi khách hàng

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Cổng hoàn thành đợt 1b

**Files:** không tạo mới.

- [ ] **Step 1: Chạy toàn bộ cổng**

```bash
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build && corepack pnpm e2e --project=desktop
```
Expected: lint/typecheck sạch; mọi unit/component test pass; build thành công; mọi E2E desktop pass (1a + 1b). Ghi số test đã chạy/đạt.

- [ ] **Step 2: Tự kiểm tra trực quan**

`corepack pnpm dev`; với tài khoản admin, quản lý HN, nhân sự, chỉ huy s-01: mở `/tong-quan`, `/tuan-tra` (bấm vài ô), `/nhan-su`, một hồ sơ (cả 6 tab), `/nhan-su/moi`, `/nhan-su/ly-lich?ids=…`, `/nhan-su/so-quan-ly-lao-dong`, `/muc-tieu/s-01`, `/bao-cao-ngay` và một báo cáo – ở 1440px và 390px, sáng và tối. Kiểm: không cuộn ngang ở 390px (trừ bảng có thanh cuộn riêng), focus ring thấy rõ, chip trạng thái có icon + chữ, vàng đồng chỉ ở vạch mục đang chọn của sidebar. Sửa lỗi tìm thấy trước khi báo.

- [ ] **Step 3: Báo cáo**

Commit SHA cuối; số unit/component/E2E đã chạy và đạt; các chỗ lệch so với plan (nếu có) kèm lý do; các mục cố ý để sau (upload tệp, gửi email, điều động, sửa quan hệ gia đình). Không báo "xong" khi còn test fail.
