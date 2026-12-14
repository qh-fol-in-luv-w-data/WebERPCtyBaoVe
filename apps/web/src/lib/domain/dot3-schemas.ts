import { z } from "zod";
import { requiredDate } from "./action-schema";
import { FormulaError, parseFormula } from "./formula";
import { diffDays, isRealDate } from "./time";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const optionalDate = z.string().refine((v) => v === "" || isRealDate(v), "Ngày không hợp lệ").transform((v) => v || null);
const intIn = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);
const text = (min: number, max: number, what: string) => z.string().trim().min(min, `${what} (ít nhất ${min} ký tự)`).max(max, `Tối đa ${max} ký tự`);
const endAfter = (from: string, to: string | null) => to === null || to >= from;

// ===== Phân ca =====
export const shiftAssignmentSchema = z.object({
  employeeId: z.string().min(1, "Chọn nhân viên"),
  shiftTemplateId: z.string().min(1, "Chọn ca"),
  shiftDate: requiredDate("Chọn ngày trực"),
  note: z.string().trim().max(200, "Ghi chú tối đa 200 ký tự"),
});
export const staffingSchema = z.object({
  shiftTemplateId: z.string().min(1, "Chọn ca"),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Chọn ít nhất một ngày"),
  headcount: intIn(1, 20, "Số người từ 1 đến 20"),
  effectiveFrom: requiredDate("Chọn ngày bắt đầu"),
  effectiveTo: optionalDate,
}).refine((v) => endAfter(v.effectiveFrom, v.effectiveTo), { path: ["effectiveTo"], message: "Ngày kết thúc phải sau ngày bắt đầu" });

export const LEAVE_TYPE_LABEL = { annual: "Nghỉ phép năm", sick: "Nghỉ ốm", personal: "Việc riêng", unpaid: "Nghỉ không lương" } as const;
export const leaveRequestSchema = z.object({
  leaveType: z.enum(["annual", "sick", "personal", "unpaid"], { error: "Chọn loại nghỉ" }),
  startDate: requiredDate("Chọn ngày bắt đầu nghỉ"),
  endDate: requiredDate("Chọn ngày cuối cùng nghỉ"),
  reason: text(5, 500, "Ghi lý do nghỉ"),
}).superRefine((v, ctx) => {
  if (!isRealDate(v.startDate) || !isRealDate(v.endDate)) return;
  if (v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Ngày cuối phải từ ngày bắt đầu trở đi" });
  else if (diffDays(v.startDate, v.endDate) >= 60) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Mỗi đơn nghỉ tối đa 60 ngày" });
});
export const swapRequestSchema = z.object({
  fromAssignmentId: z.string().min(1, "Chọn ca muốn nhường"),
  toEmployeeId: z.string().min(1, "Chọn người nhận ca"),
  reason: text(5, 300, "Ghi lý do nhường ca"),
});
export const decisionSchema = z.object({
  decision: z.enum(["approve", "reject"], { error: "Chọn Duyệt hoặc Từ chối" }),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự"),
}).refine((v) => v.decision === "approve" || v.note.length >= 5, { path: ["note"], message: "Ghi lý do từ chối (ít nhất 5 ký tự)" });

// ===== Chấm công =====
const times = {
  checkInDate: requiredDate("Chọn ngày vào"), checkInTime: z.string().regex(HHMM, "Giờ vào dạng HH:mm"),
  checkOutDate: requiredDate("Chọn ngày ra"), checkOutTime: z.string().regex(HHMM, "Giờ ra dạng HH:mm"),
  reason: text(5, 300, "Ghi lý do"),
};
const checkTimes = (v: { checkInDate: string; checkInTime: string; checkOutDate: string; checkOutTime: string }, ctx: z.RefinementCtx) => {
  if (!isRealDate(v.checkInDate) || !isRealDate(v.checkOutDate) || !HHMM.test(v.checkInTime) || !HHMM.test(v.checkOutTime)) return;
  const ms = Date.parse(`${v.checkOutDate}T${v.checkOutTime}:00+07:00`) - Date.parse(`${v.checkInDate}T${v.checkInTime}:00+07:00`);
  if (ms <= 0) ctx.addIssue({ code: "custom", path: ["checkOutTime"], message: "Giờ ra phải sau giờ vào" });
  else if (ms > 16 * 3_600_000) ctx.addIssue({ code: "custom", path: ["checkOutTime"], message: "Một lần chấm công không dài quá 16 giờ" });
};
export const attendanceManualSchema = z.object({
  employeeId: z.string().min(1, "Chọn nhân viên"), siteId: z.string().min(1, "Chọn mục tiêu"), shiftAssignmentId: z.string(), ...times,
}).superRefine(checkTimes);
export const attendanceEditSchema = z.object(times).superRefine(checkTimes);
export const attendanceRejectSchema = z.object({ reason: text(5, 300, "Ghi lý do") });

// ===== Lương =====
export const payRateSchema = z.object({
  target: z.enum(["employee", "job_title"], { error: "Chọn áp cho ai" }),
  employeeId: z.string(), jobTitle: z.string().trim(),
  hourlyRateVnd: intIn(1_000, 10_000_000, "Đơn giá là số nguyên từ 1.000 đến 10.000.000 đồng"),
  effectiveFrom: requiredDate("Chọn ngày bắt đầu"), effectiveTo: optionalDate,
}).superRefine((v, ctx) => {
  if (v.target === "employee" && !v.employeeId) ctx.addIssue({ code: "custom", path: ["employeeId"], message: "Chọn nhân viên" });
  if (v.target === "job_title" && v.jobTitle.length < 2) ctx.addIssue({ code: "custom", path: ["jobTitle"], message: "Nhập chức danh" });
  if (!endAfter(v.effectiveFrom, v.effectiveTo)) ctx.addIssue({ code: "custom", path: ["effectiveTo"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
});
export const payFormulaSchema = z.object({
  name: text(3, 100, "Nhập tên công thức"),
  expression: z.string().trim().min(1, "Nhập công thức").superRefine((v, ctx) => {
    try { parseFormula(v); } catch (e) { if (e instanceof FormulaError) ctx.addIssue({ code: "custom", message: e.pos >= 0 ? `${e.message} (vị trí ${e.pos + 1})` : e.message }); else throw e; }
  }),
});
export const payComponentSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9_]{1,19}$/, "Mã viết hoa không dấu, 2–20 ký tự, ví dụ PC_XANG"),
  name: text(3, 100, "Nhập tên khoản"),
  kind: z.enum(["allowance", "deduction"], { error: "Chọn phụ cấp hoặc khấu trừ" }),
});
export const adjustmentSchema = z.object({
  employeeId: z.string().min(1, "Chọn nhân viên"),
  componentId: z.string().min(1, "Chọn khoản"),
  amountVnd: intIn(1, 1_000_000_000, "Số tiền là số nguyên dương, tối đa 1 tỷ đồng"),
  note: text(5, 300, "Ghi nội dung"),
  sourcePeriodCode: z.string().trim().optional().default(""),
});

// ===== Hợp đồng =====
export const serviceContractSchema = z.object({
  contractNo: z.string().trim().min(3, "Nhập số hợp đồng").max(50, "Số hợp đồng tối đa 50 ký tự"),
  title: text(5, 200, "Nhập tên hợp đồng"),
  customerId: z.string().min(1, "Chọn khách hàng"),
  projectIds: z.array(z.string()),
  signedDate: optionalDate,
  effectiveFrom: requiredDate("Chọn ngày hiệu lực"),
  effectiveTo: optionalDate,
  valueVnd: z.string().trim().refine((v) => v === "" || /^\d{1,13}$/.test(v), "Giá trị là số nguyên đồng").transform((v) => (v === "" ? null : Number(v))),
  autoRenew: z.enum(["co", "khong"], { error: "Chọn Có hoặc Không" }).transform((v) => v === "co"),
  noticeDays: intIn(0, 180, "Số ngày báo trước từ 0 đến 180"),
}).refine((v) => endAfter(v.effectiveFrom, v.effectiveTo), { path: ["effectiveTo"], message: "Ngày hết hạn phải sau ngày hiệu lực" });
export const laborContractSchema = z.object({
  contractNo: z.string().trim().min(3, "Nhập số hợp đồng").max(50, "Số hợp đồng tối đa 50 ký tự"),
  employeeId: z.string().min(1, "Chọn nhân viên"),
  laborType: z.enum(["indefinite", "definite", "probation"], { error: "Chọn loại hợp đồng" }),
  signedDate: requiredDate("Chọn ngày ký"),
  effectiveFrom: requiredDate("Chọn ngày hiệu lực"),
  effectiveTo: optionalDate,
  noticeDays: intIn(0, 180, "Số ngày báo trước từ 0 đến 180"),
}).refine((v) => endAfter(v.effectiveFrom, v.effectiveTo), { path: ["effectiveTo"], message: "Ngày hết hạn phải sau ngày hiệu lực" });
export const templateSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9-]{2,19}$/, "Mã viết hoa không dấu, ví dụ TPL-HDDV"),
  contractType: z.enum(["service", "labor"], { error: "Chọn loại hợp đồng" }),
  name: text(3, 150, "Nhập tên mẫu"),
  body: z.string().min(20, "Nội dung mẫu ít nhất 20 ký tự").max(50_000, "Nội dung mẫu tối đa 50.000 ký tự")
    .refine((v) => [...v.matchAll(/\{\{([^}]*)\}\}/g)].every((m) => /^\s*[a-z0-9_]+\s*$/.test(m[1]!)), "Chỗ điền dạng {{ten_khoa}}: chữ thường không dấu, số, gạch dưới"),
});
export const docValuesSchema = z.record(z.string(), z.string().max(2000, "Tối đa 2000 ký tự"));
export const generateDocSchema = z.object({
  templateId: z.string().min(1, "Chọn mẫu"),
  contractType: z.enum(["service", "labor"]),
  contractId: z.string().min(1, "Chọn hợp đồng"),
  values: docValuesSchema,
});

// ===== Hệ thống =====
export const userSchema = z.object({
  username: z.string().trim().regex(/^[a-z0-9.]{3,30}$/, "Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu chấm"),
  displayName: text(2, 100, "Nhập tên hiển thị"),
  role: z.enum(["admin", "branch_manager", "hr", "accountant", "site_commander", "guard"], { error: "Chọn vai trò" }),
  scopeKey: z.string().min(1, "Chọn phạm vi"),
  employeeId: z.string(),
}).refine((v) => !(v.role === "site_commander" || v.role === "guard") || v.employeeId !== "", { path: ["employeeId"], message: "Chỉ huy và bảo vệ phải gắn với hồ sơ nhân viên" });
export const companySchema = z.object({
  name: text(3, 200, "Nhập tên công ty"),
  hotline: z.string().trim().regex(/^(0\d{9,10}|1[89]00 ?\d{4}( \(demo\))?)$/, "Số điện thoại gồm 10–11 số bắt đầu bằng 0, hoặc dạng 1900 xxxx"),
  defaultGraceMinutes: intIn(0, 60, "Ân hạn từ 0 đến 60 phút"),
});
export const branchSchema = z.object({
  name: text(3, 100, "Nhập tên chi nhánh"),
  address: text(5, 200, "Nhập địa chỉ"),
  phone: z.string().trim().refine((v) => /^0\d{9,10}$/.test(v.replace(/\s/g, "")), "Số điện thoại gồm 10–11 số, bắt đầu bằng 0"),
});
export const holidaySchema = z.object({ date: requiredDate("Chọn ngày lễ"), name: text(3, 100, "Nhập tên ngày lễ") });
export const shiftTemplateSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9-]{1,14}$/, "Mã viết hoa không dấu, ví dụ CA-N12"),
  name: text(3, 100, "Nhập tên ca"),
  startTime: z.string().regex(HHMM, "Giờ bắt đầu dạng HH:mm"),
  endTime: z.string().regex(HHMM, "Giờ kết thúc dạng HH:mm"),
  breakMinutes: intIn(0, 120, "Nghỉ giữa ca từ 0 đến 120 phút"),
}).refine((v) => v.startTime !== v.endTime, { path: ["endTime"], message: "Giờ kết thúc phải khác giờ bắt đầu" });

export const DOT3_FORM_SCHEMAS = {
  shiftAssignment: shiftAssignmentSchema, staffing: staffingSchema, leaveRequest: leaveRequestSchema, swapRequest: swapRequestSchema, decision: decisionSchema,
  attendanceManual: attendanceManualSchema, attendanceEdit: attendanceEditSchema, attendanceReject: attendanceRejectSchema,
  payRate: payRateSchema, payFormula: payFormulaSchema, payComponent: payComponentSchema, adjustment: adjustmentSchema,
  serviceContract: serviceContractSchema, template: templateSchema, user: userSchema, company: companySchema, branch: branchSchema, holiday: holidaySchema, shiftTemplate: shiftTemplateSchema,
} as const;
