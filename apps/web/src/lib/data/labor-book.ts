import { EDUCATION_LABEL } from "@/lib/domain/employee";
import { maskIdNumber, maskSensitive } from "@/lib/domain/employee-schema";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { pickRate } from "@/lib/domain/payroll";
import { can, inScope } from "@/lib/domain/permissions";
import type { ID } from "@/lib/domain/types";
import { diffDays, toVnDate } from "@/lib/domain/time";
import { recordAudit } from "./audit";
import { ForbiddenError } from "./errors";
import { requirePerm } from "./guards";
import { courseResultsOf } from "./training-results";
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
  const canPay = can(ctx.user, "payroll.read");
  const canAtt = can(ctx.user, "attendance.read");
  const today = toVnDate(ctx.now);
  const year = today.slice(0, 4);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const lockedPeriods = new Map(db.payrollPeriods.filter((p) => p.status === "locked").map((p) => [p.id, p]));
  // Sổ lao động là sổ của đơn vị: lấy theo chi nhánh của hồ sơ (kể cả người đã nghỉ, không còn điều động), giới hạn bởi phạm vi tài khoản
  const allowed = new Set(laborBookBranchOptions(ctx).map((b) => b.value));
  return db.employees
    .filter((e) => allowed.has(e.branchId) && (!filter.branchId || e.branchId === filter.branchId))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((e) => {
      const cert = db.qualifications.find((q) => q.employeeId === e.id && q.qualType === "security_guard_cert");
      const contract = db.laborContracts.filter((c) => c.employeeId === e.id).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      const courses = courseResultsOf(db, e.id).filter((c) => c.completedAt);
      const disciplines = db.conduct.filter((c) => c.employeeId === e.id && c.kind === "discipline");

      let salaryCell = NO_DATA;
      let raiseCell = NO_DATA;
      if (canPay) {
        const rate = pickRate(db.payRates, e, today);
        const slip = db.payslips
          .filter((s) => s.employeeId === e.id && lockedPeriods.has(s.periodId))
          .sort((a, b) => lockedPeriods.get(b.periodId)!.code.localeCompare(lockedPeriods.get(a.periodId)!.code))[0];
        if (rate || slip) {
          salaryCell = [
            rate ? `${formatVnd(rate.hourlyRateVnd)}/giờ` : "",
            slip ? `kỳ ${lockedPeriods.get(slip.periodId)!.code}: ${formatVnd(slip.netVnd)}` : "",
          ].filter(Boolean).join(" · ");
        }
        const empRates = db.payRates.filter((r) => r.employeeId === e.id).sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
        if (empRates.length > 0) raiseCell = empRates.map((r) => `${formatDate(r.effectiveFrom)}: ${formatVnd(r.hourlyRateVnd)}/giờ`).join(" → ");
      }

      let leaveCell = NO_DATA;
      let overtimeCell = NO_DATA;
      if (canAtt) {
        let leaveDays = 0;
        for (const l of db.leaveRequests) {
          if (l.employeeId !== e.id || l.status !== "approved") continue;
          const s = l.startDate > yearStart ? l.startDate : yearStart;
          const en = l.endDate < yearEnd ? l.endDate : yearEnd;
          if (s <= en) leaveDays += diffDays(s, en) + 1;
        }
        leaveCell = `${leaveDays} ngày`;
        const otMin = db.attendance
          .filter((r) => r.employeeId === e.id && r.status !== "rejected" && r.workDate.startsWith(year))
          .reduce((sum, r) => sum + r.minutes.overtime, 0);
        overtimeCell = `${(otMin / 60).toFixed(1).replace(/\.0$/, "").replace(".", ",")} giờ`;
      }

      return {
        employeeId: e.id,
        cells: [
          `${e.fullName}; ${e.gender === "male" ? "Nam" : "Nữ"}; ${formatDate(e.dob)}; ${e.nationality}; ${e.currentAddress}; CCCD ${sensitive ? e.idNumber : maskIdNumber(e.idNumber)}`,
          `${EDUCATION_LABEL[e.educationLevel]}${e.professionalLevel ? `, ${e.professionalLevel}` : ""}`,
          cert ? `Chứng chỉ NVBV ${cert.docNo ?? ""}${cert.expiryDate ? ` (hết hạn ${formatDate(cert.expiryDate)})` : ""}`.trim() : NO_DATA,
          e.jobTitle,
          // Số HĐLĐ và mã số BHXH chỉ hiện với người có employee.read_sensitive (áp dụng cả CSV vì dùng chung dòng này)
          contract ? `${LABOR_TYPE[contract.laborType]} số ${sensitive ? contract.contractNo : maskSensitive(contract.contractNo)}` : NO_DATA,
          formatDate(e.hireDate),
          e.socialInsuranceNo ? `Có – mã số ${sensitive ? e.socialInsuranceNo : maskSensitive(e.socialInsuranceNo)}` : "Chưa tham gia",
          salaryCell, raiseCell, leaveCell, overtimeCell,
          courses.length ? courses.map((c) => `${c.courseName} (${formatDate(c.completedAt!)})`).join("; ") : NO_DATA,
          disciplines.length ? disciplines.map((d) => `${d.title} (${formatDate(d.eventDate)}${d.decisionNo ? `, QĐ ${d.decisionNo}` : ""})`).join("; ") : "Không",
          NO_DATA,
          e.terminationDate ? `${formatDate(e.terminationDate)} – ${e.terminationReason ?? ""}`.trim() : NO_DATA,
        ],
      };
    });
}

/** Chống chèn công thức (CSV injection): ô bắt đầu bằng = + - @ tab CR được thêm dấu ' phía trước */
export function neutralizeFormula(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function toCsv(header: readonly string[], rows: string[][]): string {
  const cell = (v: string) => {
    const t = neutralizeFormula(v);
    return /[",\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return `\uFEFF${[header as string[], ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}

/** Tạo CSV sổ lao động và ghi audit; ném ForbiddenError nếu thiếu quyền hoặc ngoài phạm vi */
export function exportLaborBookCsv(ctx: Ctx, branchId: ID | null): { csv: string; filename: string } {
  const rows = laborBookRows(ctx, { branchId });
  const code = branchId ? (ctx.db.branches.find((b) => b.id === branchId)?.code ?? "TAT-CA") : "TAT-CA";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "labor_book.export", entityType: "report", entityId: "so-quan-ly-lao-dong", summary: `Xuất sổ quản lý lao động (${code}, ${rows.length} dòng)`, before: null, after: { branchId } });
  const csv = toCsv(["STT", ...LABOR_BOOK_COLUMNS], rows.map((r, i) => [String(i + 1), ...r.cells]));
  return { csv, filename: `so-quan-ly-lao-dong-${code}-${toVnDate(ctx.now)}.csv` };
}
