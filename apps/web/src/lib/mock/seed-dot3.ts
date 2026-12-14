import { splitMinutes } from "@/lib/domain/attendance";
import { fillTemplate, placeholdersOf } from "@/lib/domain/contract";
import { docxToMarkdown } from "@/lib/domain/docx-markdown";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { DEFAULT_FORMULA } from "@/lib/domain/formula";
import { canPublish, rosterIssues } from "@/lib/domain/shift";
import { calcPayslip, monthPeriod, type PayAdjustmentInput } from "@/lib/domain/payroll";
import { addDays, addMinutes, diffDays, monthKey, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type {
  AttendanceRecord, ContractTemplate, Employee, ID, ISODate, LeaveRequest, PayrollAdjustment, ServiceContract, ShiftAssignment, ShiftSwapRequest,
} from "@/lib/domain/types";
import {
  buildLegacyLaborDocx, buildLegacyServiceDocx, LABOR_CONTRACT_TEMPLATE_BODY, loadScanPdf,
  SERVICE_CONTRACT_TEMPLATE_BODY, SERVICE_CONTRACT_TEMPLATE_V2_BODY,
} from "./contract-real-data";
import { DOT3, IDS } from "./fixtures";
import { formulaForPeriod, payrollInputHash } from "./payroll-input";
import { sha256Hex } from "./photo";
import { plannedTimes, rosterCheckInput, toPlanned } from "./roster-check";
import type { Db } from "./store";

const T = DOT3.shiftTemplates;
const at = (d: Date) => toIsoVn(d);

/** Dữ liệu Đợt 3. Không dùng RNG; chỉ thêm bảng mới, trừ `effectiveTo` của HĐ lao động xác định thời hạn (Q24). */
export function seedDot3(db: Db, now: Date): void {
  const today = toVnDate(now);
  const nowIso = at(now);
  seedSettings(db);
  seedLaborContracts(db, today);
  const ctx = seedRosters(db, today);
  seedRequests(db, now, today, ctx);
  seedAttendance(db, now, today);
  seedPayroll(db, now, today);
  seedContracts(db, nowIso, today);
}

// ===== Cài đặt, ca mẫu, ngày lễ =====
function seedSettings(db: Db): void {
  const tpl = (id: ID, code: string, name: string, startTime: string, endTime: string) =>
    ({ id, code, name, startTime, endTime, breakMinutes: 0, isOvernight: endTime <= startTime, active: true });
  db.shiftTemplates.push(
    tpl(T.s, "CA-S", "Ca sáng 8 giờ", "06:00", "14:00"),
    tpl(T.c, "CA-C", "Ca chiều 8 giờ", "14:00", "22:00"),
    tpl(T.d, "CA-D", "Ca đêm 8 giờ", "22:00", "06:00"),
    tpl(T.n12, "CA-N12", "Ca ngày 12 giờ", "06:00", "18:00"),
    tpl(T.d12, "CA-D12", "Ca đêm 12 giờ", "18:00", "06:00"),
  );
  db.holidays.push(
    { date: "2027-01-01", name: "Tết Dương lịch" },
    ...["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"].map((date) => ({ date, name: "Tết Nguyên đán" })),
    { date: "2027-04-16", name: "Giỗ Tổ Hùng Vương (giả định)" },
    { date: "2027-04-30", name: "Ngày Chiến thắng" },
    { date: "2027-05-01", name: "Quốc tế Lao động" },
    { date: "2027-09-02", name: "Quốc khánh" },
    { date: "2027-09-03", name: "Quốc khánh (nghỉ thêm)" },
  );
}

/** Bảo vệ đầu tiên của S01 trong danh sách điều động (cũng là tài khoản demo `baove.s01`) */
function firstGuardS1(db: Db): ID {
  return db.assignments.find((a) => a.siteId === IDS.sites.s1 && a.endDate === null && a.assignmentRole === "guard")!.employeeId;
}

/** Q24: HĐ xác định thời hạn có ngày hết hạn; đúng một HĐ sắp hết hạn (bảo vệ đầu tiên S01) */
function seedLaborContracts(db: Db, today: ISODate): void {
  const floor = addDays(today, 200);
  const expiringEmp = firstGuardS1(db);
  for (const c of db.laborContracts) {
    if (c.employeeId === expiringEmp) { c.laborType = "definite"; c.effectiveTo = addDays(today, 20); continue; }
    if (c.laborType !== "definite" || c.status !== "active") continue;
    const [y, m, d] = c.effectiveFrom.split("-") as [string, string, string];
    const plus36 = addDays(`${Number(y) + 3}-${m}-${d}`, -1);
    c.effectiveTo = plus36 > floor ? plus36 : floor;
  }
}

// ===== Phân ca =====
interface RosterCtx { guardsBySite: Map<ID, ID[]>; w0: ISODate; managerOf: (siteId: ID) => ID }

/** Bảo vệ được xếp lịch: đang điều động, còn làm việc, chứng chỉ còn hạn ít nhất tới hết tuần sau */
function eligibleGuards(db: Db, siteId: ID, until: ISODate): ID[] {
  const certOk = (id: ID) => db.qualifications.some((q) => q.employeeId === id && q.qualType === "security_guard_cert" && (q.expiryDate === null || q.expiryDate >= until));
  return db.assignments
    .filter((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === "guard")
    .map((a) => a.employeeId)
    .filter((id) => db.employees.find((e) => e.id === id)?.status === "active" && certOk(id));
}

function seedRosters(db: Db, today: ISODate): RosterCtx {
  const w0 = weekStartOf(today);
  const firstWeek = weekStartOf(`${monthKey(addDays(`${monthKey(today)}-01`, -1))}-01`);
  const lastWeek = addDays(w0, 7);
  const guardS1 = firstGuardS1(db);
  const managerOf = (siteId: ID) => {
    const site = db.sites.find((s) => s.id === siteId)!;
    return db.users.find((u) => u.role === "branch_manager" && u.scope.branchId === site.branchId)?.id ?? IDS.users.admin;
  };
  const guardsBySite = new Map<ID, ID[]>();
  for (const site of db.sites) {
    db.staffing.push(
      { id: `sf-${site.code}-n12`, siteId: site.id, shiftTemplateId: T.n12, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: 1, effectiveFrom: "2026-01-01", effectiveTo: null },
      { id: `sf-${site.code}-d12`, siteId: site.id, shiftTemplateId: T.d12, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: 1, effectiveFrom: "2026-01-01", effectiveTo: null },
    );
    let guards = eligibleGuards(db, site.id, addDays(lastWeek, 6));
    // `baove.s01` trực ca đêm 12 giờ hôm nay (chỉ số 1 ứng với ca đêm của ngày 0)
    if (site.id === IDS.sites.s1 && guards.includes(guardS1)) { const rest = guards.filter((x) => x !== guardS1); guards = [rest[0]!, guardS1, ...rest.slice(1)]; }
    guardsBySite.set(site.id, guards);
    const n = guards.length;
    for (let week = firstWeek; week <= lastWeek; week = addDays(week, 7)) {
      const draft = site.id === IDS.sites.s1 && week === lastWeek;
      const rosterId = `ro-${site.code}-${week}`;
      db.rosters.push({
        id: rosterId, siteId: site.id, weekStart: week, status: draft ? "draft" : "published", createdBy: managerOf(site.id), createdAt: at(addMinutes(new Date(`${week}T09:00:00+07:00`), -7 * 24 * 60)),
        publishedBy: draft ? null : managerOf(site.id), publishedAt: draft ? null : at(addMinutes(new Date(`${week}T09:00:00+07:00`), -4 * 24 * 60)),
      });
      for (let d = 0; d < 7; d++) {
        const date = addDays(week, d);
        const k = diffDays(today, date);
        const mod = (x: number) => ((x % n) + n) % n;
        pushShift(db, rosterId, site.id, guards[mod(2 * k)]!, T.n12, date, "manual");
        pushShift(db, rosterId, site.id, guards[mod(2 * k + 1)]!, T.d12, date, "manual");
      }
    }
  }
  // Lịch nháp S01 tuần sau: hai chỗ sai có chủ ý (luật P3)
  const draftId = `ro-S01-${lastWeek}`;
  const inDraft = (date: ISODate, tpl: ID) => db.shiftAssignments.find((a) => a.rosterId === draftId && a.shiftDate === date && a.shiftTemplateId === tpl)!;
  const monNight = inDraft(lastWeek, T.d12), tueDay = inDraft(addDays(lastWeek, 1), T.n12);
  tueDay.employeeId = monNight.employeeId;
  tueDay.note = "Xếp tạm, cần kiểm lại";
  const sunDay = inDraft(addDays(lastWeek, 6), T.n12);
  db.shiftAssignments.splice(db.shiftAssignments.indexOf(sunDay), 1);
  return { guardsBySite, w0, managerOf };
}

function pushShift(db: Db, rosterId: ID, siteId: ID, employeeId: ID, templateId: ID, date: ISODate, source: ShiftAssignment["source"], over: Partial<ShiftAssignment> = {}): ShiftAssignment {
  const { start, end, breakMinutes } = plannedTimes(db, templateId, date);
  const tpl = db.shiftTemplates.find((t) => t.id === templateId)!;
  const a: ShiftAssignment = {
    id: `sh-${siteId}-${date}-${tpl.code}${over.replacesAssignmentId ? "-r" : ""}`, rosterId, siteId, employeeId, shiftTemplateId: templateId, shiftDate: date,
    plannedStart: at(start), plannedEnd: at(end), breakMinutes, source, status: "planned", replacesAssignmentId: null, absentAt: null, replacedAt: null, note: "",
    ...over,
  };
  db.shiftAssignments.push(a);
  return a;
}

// ===== Đơn nghỉ, nhường ca, ca vắng =====
function seedRequests(db: Db, now: Date, today: ISODate, ctx: RosterCtx): void {
  const S = IDS.sites;
  const g = (siteId: ID, i: number) => ctx.guardsBySite.get(siteId)![i]!;
  const w1 = addDays(ctx.w0, 7);
  const base = (id: ID, employeeId: ID, over: Partial<LeaveRequest>): LeaveRequest => ({
    id, employeeId, leaveType: "annual", startDate: today, endDate: today, reason: "", status: "pending", createdAt: at(addMinutes(now, -26 * 60)),
    decidedBy: null, decidedAt: null, decisionNote: "", ...over,
  });
  // Đơn chờ duyệt: bảo vệ thứ 3 của S01 (không phải `baove.s01`), 2 ngày tuần sau
  db.leaveRequests.push(base("lr-01", g(S.s1, 2), { startDate: addDays(w1, 3), endDate: addDays(w1, 4), reason: "Về quê dự đám cưới em gái." }));

  // Đơn đã duyệt ở S02: ca đầu tiên sau hôm nay của bảo vệ thứ 3 thành vắng, đã có người thay (luật P6, P7)
  const absentEmp = g(S.s2, 2);
  const target = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.employeeId === absentEmp && a.shiftDate > today).sort((a, b) => a.shiftDate.localeCompare(b.shiftDate))[0]!;
  const decidedAt = at(addMinutes(now, -20 * 60));
  db.leaveRequests.push(base("lr-02", absentEmp, { leaveType: "sick", startDate: target.shiftDate, endDate: target.shiftDate, reason: "Ốm, có giấy khám bệnh.", status: "approved", decidedBy: ctx.managerOf(S.s2), decidedAt }));
  Object.assign(target, { status: "replaced", absentAt: decidedAt, replacedAt: at(addMinutes(now, -18 * 60)) });
  const guards2 = ctx.guardsBySite.get(S.s2)!;
  const replacer = guards2[(guards2.indexOf(absentEmp) + 3) % guards2.length]!;
  pushShift(db, target.rosterId, S.s2, replacer, target.shiftTemplateId, target.shiftDate, "replacement", { replacesAssignmentId: target.id, note: "Thay ca nghỉ ốm" });

  db.leaveRequests.push(base("lr-03", g(S.s3, 1), { leaveType: "personal", startDate: addDays(today, 2), endDate: addDays(today, 3), reason: "Việc gia đình.", status: "rejected", decidedBy: ctx.managerOf(S.s3), decidedAt, decisionNote: "Tuần này mục tiêu thiếu người, đề nghị chọn tuần sau." }));

  // Ca vắng S03 chưa thay, đánh vắng 30 giờ trước (P8: quá 24 giờ)
  const s3Emp = g(S.s3, 0);
  const s3Shift = db.shiftAssignments.filter((a) => a.siteId === S.s3 && a.employeeId === s3Emp && a.shiftDate > today && a.status === "planned").sort((a, b) => a.shiftDate.localeCompare(b.shiftDate))[0]!;
  Object.assign(s3Shift, { status: "absent", absentAt: at(addMinutes(now, -30 * 60)), note: "Báo ốm qua điện thoại" });

  // Nhường ca: S04 có đơn chờ `baove.s04` trả lời; S01 có đơn đã nhận, chờ chỉ huy duyệt (luật P5)
  const guardS4 = db.users.find((u) => u.id === IDS.users.guardS4)!.employeeId!;
  const swap = (id: ID, siteId: ID, toEmployeeId: ID, status: ShiftSwapRequest["status"], reason: string): void => {
    // Ca đầu tiên còn hơn 24 giờ, trên lịch đã công bố, mà người nhận nhận được không phạm luật P3
    const published = new Set(db.rosters.filter((r) => r.status === "published").map((r) => r.id));
    const shift = db.shiftAssignments
      .filter((a) => a.siteId === siteId && a.status === "planned" && a.employeeId !== toEmployeeId && published.has(a.rosterId) && Date.parse(a.plannedStart) > now.getTime() + 24 * 3_600_000)
      .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart))
      .find((a) => canPublish(rosterIssues(rosterCheckInput(db, siteId, weekStartOf(a.shiftDate), { removeIds: [a.id], add: [{ ...toPlanned(a), id: "thu", employeeId: toEmployeeId }] }))));
    if (!shift) return; // seed theo giờ thật: cuối tuần có thể không còn ca phù hợp
    db.swapRequests.push({ id, fromAssignmentId: shift.id, requesterId: shift.employeeId, toEmployeeId, reason, status, createdAt: at(addMinutes(now, -5 * 60)),
      acceptedAt: status === "accepted" ? at(addMinutes(now, -3 * 60)) : null, decidedBy: null, decidedAt: null, decisionNote: "" });
  };
  swap("sw-01", S.s4, guardS4, "pending", "Có lịch khám sức khỏe định kỳ.");
  const s1Guards = ctx.guardsBySite.get(S.s1)!;
  swap("sw-02", S.s1, s1Guards[s1Guards.length - 1]!, "accepted", "Đưa con đi tiêm phòng.");
}

// ===== Chấm công =====
function seedAttendance(db: Db, now: Date, today: ISODate): void {
  const lastMonth = monthKey(addDays(`${monthKey(today)}-01`, -1));
  const commanderOf = (siteId: ID) => {
    const branchId = db.sites.find((s) => s.id === siteId)!.branchId;
    return (db.users.find((u) => u.role === "site_commander" && u.scope.siteId === siteId) ?? db.users.find((u) => u.role === "branch_manager" && u.scope.branchId === branchId))?.id ?? IDS.users.admin;
  };
  const holidays = new Set(db.holidays.map((h) => h.date));
  const done = db.shiftAssignments
    .filter((a) => a.status === "planned" && monthKey(a.shiftDate) >= lastMonth && Date.parse(a.plannedStart) < now.getTime())
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart) || a.id.localeCompare(b.id));
  const K = [0, 3, 12, -10], M = [0, 0, 25, -8];
  let commanderDone = false;
  done.forEach((a, i) => {
    const start = new Date(a.plannedStart), end = new Date(a.plannedEnd);
    const checkIn = addMinutes(start, K[i % 4]!);
    const ongoing = end.getTime() > now.getTime();
    const checkOut = ongoing ? null : addMinutes(end, M[i % 4]!);
    if (ongoing && checkOut === null && checkIn.getTime() > now.getTime()) return;
    const split = checkOut ? splitMinutes({ checkIn, checkOut, plannedStart: start, plannedEnd: end, breakMinutes: a.breakMinutes, holidays }) : null;
    const status: AttendanceRecord["status"] = ongoing ? "open" : monthKey(a.shiftDate) === lastMonth ? "pay_approved" : a.shiftDate <= addDays(today, -2) ? "time_approved" : "pending";
    const byCommander = !commanderDone && !ongoing && a.siteId === IDS.sites.s1 && a.shiftDate === addDays(today, -1);
    if (byCommander) commanderDone = true;
    const approver = commanderOf(a.siteId);
    const closedAt = checkOut ? at(addMinutes(checkOut, 60)) : null;
    db.attendance.push({
      id: `at-${a.id}`, employeeId: a.employeeId, siteId: a.siteId, shiftAssignmentId: a.id, workDate: a.shiftDate,
      checkInAt: at(checkIn), checkOutAt: checkOut ? at(checkOut) : null,
      method: byCommander ? "commander" : "app", methodNote: byCommander ? "Điện thoại hỏng" : "", recordedBy: byCommander ? approver : (db.employees.find((e) => e.id === a.employeeId)!.userId ?? approver),
      minutes: split?.minutes ?? { regular: 0, night: 0, overtime: 0, holiday: 0 }, lateMinutes: split?.lateMinutes ?? Math.max(0, K[i % 4]!), earlyLeaveMinutes: split?.earlyLeaveMinutes ?? 0,
      status,
      timeApprovedBy: status === "time_approved" || status === "pay_approved" ? approver : null, timeApprovedAt: status === "time_approved" || status === "pay_approved" ? closedAt : null,
      payApprovedBy: status === "pay_approved" ? IDS.users.accountant : null, payApprovedAt: status === "pay_approved" ? closedAt : null,
      rejectReason: "", returnNote: "",
    });
  });
}

// ===== Lương =====
function seedPayroll(db: Db, now: Date, today: ISODate): void {
  const C = DOT3.components;
  const thisMonth = monthKey(today);
  const lastMonth = monthKey(addDays(`${thisMonth}-01`, -1));
  const createdAt = "2026-01-01T08:00:00+07:00";
  const guardS1 = firstGuardS1(db);
  db.payRates.push(
    { id: "pr-bv", employeeId: null, jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: 28_000, effectiveFrom: "2026-01-01", effectiveTo: null, createdBy: IDS.users.accountant, createdAt },
    { id: "pr-ch", employeeId: null, jobTitle: "Chỉ huy mục tiêu", hourlyRateVnd: 35_000, effectiveFrom: "2026-01-01", effectiveTo: null, createdBy: IDS.users.accountant, createdAt },
    { id: "pr-nv0002-a", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: `${lastMonth}-01`, effectiveTo: `${thisMonth}-04`, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -40 * 24 * 60)) },
    { id: "pr-nv0002-b", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: `${thisMonth}-05`, effectiveTo: null, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -2 * 24 * 60)) },
  );
  db.payFormulas.push({ id: DOT3.formula, code: "LUONG_GIO", name: "Lương giờ công", version: 1, expression: DEFAULT_FORMULA, status: "active", effectiveFrom: "2026-01-01", createdBy: IDS.users.admin, createdAt });
  db.payComponents.push(
    { id: C.luongGio, code: "LUONG_GIO", name: "Lương giờ công", kind: "earning", active: true },
    { id: C.xang, code: "PC_XANG", name: "Phụ cấp xăng xe", kind: "allowance", active: true },
    { id: C.trachNhiem, code: "PC_TRACH_NHIEM", name: "Phụ cấp trách nhiệm", kind: "allowance", active: true },
    { id: C.dongPhuc, code: "KT_DONG_PHUC", name: "Khấu trừ đồng phục", kind: "deduction", active: true },
  );
  const period = (code: string) => {
    const m = monthPeriod(code);
    return { id: `pp-${code}`, ...m, status: "open" as const, calculatedAt: null, calculatedBy: null, inputHash: null, lockedAt: null, lockedBy: null };
  };
  const prev = period(lastMonth), cur = period(thisMonth);
  db.payrollPeriods.push(prev, cur);

  const adj = (id: ID, periodId: ID, employeeId: ID, componentId: ID, amountVnd: number, note: string): PayrollAdjustment =>
    ({ id, periodId, employeeId, componentId, amountVnd, note, sourcePeriodCode: null, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -3 * 24 * 60)) });
  const commanders = db.assignments.filter((a) => a.assignmentRole === "commander" && a.endDate === null).map((a) => a.employeeId);
  commanders.forEach((e, i) => db.payrollAdjustments.push(adj(`pa-prev-${i + 1}`, prev.id, e, C.trachNhiem, 500_000, "Phụ trách mục tiêu")));
  const s1Guards = db.shiftAssignments.filter((a) => a.siteId === IDS.sites.s1).map((a) => a.employeeId).filter((v, i, xs) => xs.indexOf(v) === i).slice(0, 3);
  s1Guards.forEach((e, i) => db.payrollAdjustments.push(adj(`pa-cur-${i + 1}`, cur.id, e, C.xang, 300_000, "Đi tuần khu vực xa")));
  db.payrollAdjustments.push(adj("pa-cur-dp", cur.id, s1Guards[0]!, C.dongPhuc, 150_000, "Bộ đồng phục mùa đông"));

  // Kỳ trước: tính và khóa (L8, L9)
  const calcAt = at(new Date(`${prev.cutoffDate}T10:00:00+07:00`));
  for (const p of calcPayslips(db, prev.id, calcAt)) db.payslips.push(p);
  Object.assign(prev, { status: "locked", calculatedAt: calcAt, calculatedBy: IDS.users.accountant, inputHash: payrollInputHash(db, prev), lockedAt: at(new Date(`${prev.cutoffDate}T15:00:00+07:00`)), lockedBy: IDS.users.accountant });
}

/** Tính phiếu lương cho mọi người có công đã duyệt lương hoặc có điều chỉnh trong kỳ. Dùng chung với Task 4 khi tính kỳ. */
export function calcPayslips(db: Db, periodId: ID, calculatedAt: string): import("@/lib/domain/types").Payslip[] {
  const period = db.payrollPeriods.find((p) => p.id === periodId)!;
  const formula = formulaForPeriod(db, period.startDate);
  const records = db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate);
  const adjustments = db.payrollAdjustments.filter((a) => a.periodId === periodId);
  const empIds = [...new Set([...records.map((r) => r.employeeId), ...adjustments.map((a) => a.employeeId)])].sort();
  return empIds.map((id) => {
    const e: Employee = db.employees.find((x) => x.id === id)!;
    const adjInputs: PayAdjustmentInput[] = adjustments.filter((a) => a.employeeId === id).map((a) => {
      const c = db.payComponents.find((x) => x.id === a.componentId)!;
      return { componentCode: c.code, componentName: c.name, kind: c.kind === "deduction" ? "deduction" : "allowance", amountVnd: a.amountVnd, note: a.note };
    });
    const calc = calcPayslip({ employee: e, records: records.filter((r) => r.employeeId === id), rates: db.payRates, expression: formula.expression, adjustments: adjInputs });
    return {
      id: `ps-${period.code}-${e.code}`, periodId, employeeId: id, totalMinutes: calc.minutes, lines: calc.lines, grossVnd: calc.grossVnd, deductionVnd: calc.deductionVnd, netVnd: calc.netVnd,
      rateSnapshot: calc.rateSnapshot, formulaSnapshot: { code: formula.code, version: formula.version, expression: formula.expression }, calculatedAt,
    };
  });
}

// ===== Hợp đồng =====
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function seedContracts(db: Db, nowIso: string, today: ISODate): void {
  const SC = DOT3.serviceContracts, TP = DOT3.templates;
  const tpl = (id: ID, code: string, contractType: ContractTemplate["contractType"], name: string, version: number, body: string, status: ContractTemplate["status"]): ContractTemplate => ({
    id, code, contractType, name, version, body, placeholders: placeholdersOf(body), status, createdBy: IDS.users.hr, createdAt: "2026-06-01T09:00:00+07:00",
    approvedBy: status === "legal_approved" ? IDS.users.admin : null, approvedAt: status === "legal_approved" ? "2026-06-05T09:00:00+07:00" : null,
  });
  db.contractTemplates.push(
    tpl(TP.service, "TPL-HDDV", "service", "Hợp đồng dịch vụ bảo vệ (Nghị định 96/2016)", 1, SERVICE_CONTRACT_TEMPLATE_BODY, "legal_approved"),
    tpl(TP.labor, "TPL-HDLD", "labor", "Hợp đồng lao động bảo vệ (BLLĐ 2019)", 1, LABOR_CONTRACT_TEMPLATE_BODY, "legal_approved"),
    tpl(TP.serviceDraft, "TPL-HDDV", "service", "Hợp đồng dịch vụ bảo vệ (Nghị định 96/2016)", 2, SERVICE_CONTRACT_TEMPLATE_V2_BODY, "draft"),
  );

  const pushScanDoc = (
    docId: ID, contractType: "service" | "labor", contractId: ID, kind: "main" | "annex",
    title: string, fileName: string, createdBy: ID, createdAt: string, fallbackText: string,
  ) => {
    const bytes = loadScanPdf(fileName, fallbackText);
    db.contractDocuments.push({
      id: docId, contractType, contractId, kind, source: "upload_scan", version: 1, title,
      file: { name: fileName, sizeBytes: bytes.length, sha256: sha256Hex(bytes) },
      contentMarkdown: null, warnings: [], templateId: null, filledValues: {}, status: "approved",
      createdBy, createdAt, approvedBy: createdBy, approvedAt: createdAt,
    });
    db.contractFiles[docId] = { name: fileName, mime: "application/pdf", bytes };
  };

  const pushWordDoc = (
    docId: ID, contractType: "service" | "labor", contractId: ID,
    title: string, fileName: string, bytes: Buffer, createdBy: ID, createdAt: string,
  ) => {
    const conv = docxToMarkdown(bytes);
    db.contractDocuments.push({
      id: docId, contractType, contractId, kind: "main", source: "upload_word", version: 1, title,
      file: { name: fileName, sizeBytes: bytes.length, sha256: sha256Hex(bytes) },
      contentMarkdown: conv.markdown, warnings: conv.warnings, templateId: null, filledValues: {}, status: "approved",
      createdBy, createdAt, approvedBy: IDS.users.admin, approvedAt: createdAt,
    });
    db.contractFiles[docId] = { name: fileName, mime: DOCX_MIME, bytes };
  };

  const ids = [SC.c1, SC.c2, SC.c3];
  const scanConfigs = [
    { docId: `cd-${SC.c1}-scan`, kind: "main" as const, title: "Bản scan HĐ đã ký đóng dấu", file: "sc-01-hop-dong-dich-vu-2026-scan.pdf", at: "2025-12-22T09:30:00+07:00" },
    { docId: `cd-${SC.c2}-scan`, kind: "annex" as const, title: "Phụ lục 01 (bản scan có chữ ký)", file: "phu-luc-01-bo-sung-muc-tieu-scan.pdf", at: "2026-09-02T10:00:00+07:00" },
    { docId: `cd-${SC.c3}-scan`, kind: "main" as const, title: "Bản scan HĐ đã ký đóng dấu", file: "sc-03-hop-dong-dich-vu-2026-scan.pdf", at: "2026-06-25T14:15:00+07:00" },
  ];

  db.customers.forEach((c, i) => {
    const projectIds = db.projects.filter((p) => p.customerId === c.id).map((p) => p.id);
    const from = i === 0 ? addDays(today, 20 - 365) : "2026-07-01";
    const to = i === 0 ? addDays(today, 20) : "2027-06-30";
    const value = [1_200_000_000, 960_000_000, 540_000_000][i] ?? 500_000_000;
    const sc: ServiceContract = {
      id: ids[i]!, contractNo: `${String(i + 1).padStart(2, "0")}/2026/HĐDV`, title: `Dịch vụ bảo vệ ${c.name}`, customerId: c.id, projectIds,
      signedDate: addDays(from, -10), effectiveFrom: from, effectiveTo: to, valueVnd: value, autoRenew: false, noticeDays: 30, status: "active",
    };
    db.serviceContracts.push(sc);
    const values: Record<string, string> = {
      so_hop_dong: sc.contractNo, ngay_ky: formatDate(sc.signedDate!), ten_khach_hang: c.name, dia_chi_khach_hang: c.address, ma_so_thue: c.taxCode,
      ten_cong_ty: db.settings.company.name, danh_sach_muc_tieu: db.sites.filter((s) => s.customerId === c.id).map((s) => `- ${s.code} – ${s.name}`).join("\n"),
      gia_tri_hop_dong: formatVnd(value), ngay_hieu_luc: formatDate(from), ngay_het_han: formatDate(to),
    };
    const filled = fillTemplate(SERVICE_CONTRACT_TEMPLATE_BODY, values);
    db.contractDocuments.push({
      id: `cd-${sc.id}-1`, contractType: "service", contractId: sc.id, kind: "main", source: "generated", version: 1, title: "Hợp đồng chính",
      file: null, contentMarkdown: filled.text, warnings: [], templateId: TP.service, filledValues: values, status: "approved",
      createdBy: IDS.users.managerHn, createdAt: `${addDays(from, -15)}T09:00:00+07:00`, approvedBy: IDS.users.admin, approvedAt: `${addDays(from, -12)}T09:00:00+07:00`,
    });
    const scanCfg = scanConfigs[i];
    if (scanCfg) {
      pushScanDoc(scanCfg.docId, "service", sc.id, scanCfg.kind, scanCfg.title, scanCfg.file, IDS.users.managerHn, scanCfg.at, `${sc.contractNo} - Ban scan hop dong`);
    }
  });

  const c1 = db.customers[0]!;
  const c2 = db.customers[1]!;
  db.serviceContracts.push({
    id: SC.draft, contractNo: "05/2026/HĐDV", title: `Mở rộng mục tiêu ${c1.name}`, customerId: c1.id, projectIds: [], signedDate: null,
    effectiveFrom: addDays(today, 21), effectiveTo: addDays(today, 21 + 364), valueVnd: null, autoRenew: true, noticeDays: 30, status: "draft",
  });

  // 2 hợp đồng dịch vụ cũ (đã thanh lý) nhập sẵn từ Word + đính kèm bản scan PDF để đối chiếu
  const legacyServiceSeeds = [
    {
      id: "sc-old-01",
      contractNo: "12/2024/HĐDV",
      customer: c1,
      title: `Dịch vụ bảo vệ tòa nhà ${c1.name} (2024–2025)`,
      signedDate: "2024-06-20" as ISODate,
      signedText: "20 tháng 06 năm 2024",
      from: "2024-07-01" as ISODate,
      to: "2025-06-30" as ISODate,
      valueVnd: 1_080_000_000,
      monthlyTotalText: "90.000.000 VNĐ/tháng",
      totalValueText: "1.080.000.000 VNĐ",
      customerRep: "Ông Trần Minh Khôi – Trưởng BQL",
      wordName: "hd-12-2024-an-phu.docx",
      scanName: "hd-cu-12-2024-an-phu-scan.pdf",
      createdAt: "2024-06-25T10:00:00+07:00",
      sites: [
        { code: "S01", name: "An Phú Tower (demo)", address: "Cầu Giấy, Hà Nội", posts: 3, monthlyFeeVnd: 18_000_000 },
        { code: "S02", name: "An Phú Riverside (demo)", address: "Long Biên, Hà Nội", posts: 2, monthlyFeeVnd: 18_000_000 },
      ],
    },
    {
      id: "sc-old-02",
      contractNo: "08/2025/HĐDV",
      customer: c2,
      title: `Dịch vụ bảo vệ hệ thống ${c2.name} (2025–2026)`,
      signedDate: "2025-06-18" as ISODate,
      signedText: "18 tháng 06 năm 2025",
      from: "2025-07-01" as ISODate,
      to: "2026-06-30" as ISODate,
      valueVnd: 888_000_000,
      monthlyTotalText: "74.000.000 VNĐ/tháng",
      totalValueText: "888.000.000 VNĐ",
      customerRep: "Bà Lê Thu Hà – Giám đốc vận hành",
      wordName: "hd-08-2025-hoa-binh.docx",
      scanName: "hd-cu-08-2025-hoa-binh-scan.pdf",
      createdAt: "2025-06-20T14:00:00+07:00",
      sites: [
        { code: "S03", name: "Hòa Bình Mart Cầu Giấy (demo)", address: "Cầu Giấy, Hà Nội", posts: 2, monthlyFeeVnd: 18_500_000 },
        { code: "S04", name: "Hòa Bình Mart Quận 7 (demo)", address: "Quận 7, TP. Hồ Chí Minh", posts: 2, monthlyFeeVnd: 18_500_000 },
      ],
    },
  ];
  for (const old of legacyServiceSeeds) {
    db.serviceContracts.push({
      id: old.id, contractNo: old.contractNo, title: old.title, customerId: old.customer.id,
      projectIds: db.projects.filter((p) => p.customerId === old.customer.id).map((p) => p.id),
      signedDate: old.signedDate, effectiveFrom: old.from, effectiveTo: old.to,
      valueVnd: old.valueVnd, autoRenew: false, noticeDays: 30, status: "terminated",
    });
    const docxBytes = buildLegacyServiceDocx({
      contractNo: old.contractNo,
      signedDateText: old.signedText,
      customerName: old.customer.name,
      customerAddress: old.customer.address,
      customerTaxCode: old.customer.taxCode,
      customerRep: old.customerRep,
      companyName: db.settings.company.name,
      companyRep: "Ông Nguyễn Minh Đức – Giám đốc",
      companyLicenseNo: "118/GCN-PC06",
      sites: old.sites,
      effectiveFromText: formatDate(old.from),
      effectiveToText: formatDate(old.to),
      monthlyTotalText: old.monthlyTotalText,
      totalValueText: old.totalValueText,
      durationMonths: 12,
    });
    pushWordDoc(`cd-${old.id}-word`, "service", old.id, "Hợp đồng gốc (Word)", old.wordName, docxBytes, IDS.users.managerHn, old.createdAt);
    pushScanDoc(`cd-${old.id}-scan`, "service", old.id, "main", "Bản scan HĐ đã ký đóng dấu", old.scanName, IDS.users.managerHn, old.createdAt, `${old.contractNo} - Ban scan hop dong cu`);
  }

  // Gắn bản Word + bản scan thật cho 3 HĐ lao động đang hiệu lực đầu tiên
  const laborTypeTextMap = {
    definite: "Hợp đồng lao động xác định thời hạn",
    indefinite: "Hợp đồng lao động không xác định thời hạn",
    probation: "Hợp đồng thử việc",
  } as const;
  for (const lc of db.laborContracts.filter((c) => c.status === "active").slice(0, 3)) {
    const emp = db.employees.find((e) => e.id === lc.employeeId);
    if (!emp) continue;
    const docxBytes = buildLegacyLaborDocx({
      contractNo: lc.contractNo,
      signedDateText: formatDate(lc.signedDate),
      companyName: db.settings.company.name,
      companyTaxCode: "0108899001",
      companyAddress: "Cầu Giấy, Hà Nội",
      companyRep: "Bà Lê Thị Thu Hằng – Trưởng phòng Nhân sự",
      employeeName: emp.fullName,
      employeeDobText: formatDate(emp.dob),
      employeeIdNumber: emp.idNumber,
      employeeAddress: emp.permanentAddress,
      jobTitle: emp.jobTitle,
      laborTypeText: laborTypeTextMap[lc.laborType],
      effectiveFromText: formatDate(lc.effectiveFrom),
      effectiveToText: lc.effectiveTo ? formatDate(lc.effectiveTo) : null,
      hourlyRateText: "42.000 đ/giờ",
      monthlyBaseText: "9.800.000 đ/tháng",
      allowanceText: "850.000 đ/tháng",
    });
    const createdAt = `${lc.signedDate}T09:30:00+07:00`;
    pushWordDoc(`cd-${lc.id}-word`, "labor", lc.id, "Hợp đồng lao động gốc (Word)", `hdld-${emp.code.toLowerCase()}.docx`, docxBytes, IDS.users.hr, createdAt);
    pushScanDoc(`cd-${lc.id}-scan`, "labor", lc.id, "main", "Bản scan HĐLĐ đã ký đóng dấu", "hd-lao-dong-mau-scan.pdf", IDS.users.hr, createdAt, `${lc.contractNo} - Ban scan HDLD`);
  }

  void nowIso;
}
