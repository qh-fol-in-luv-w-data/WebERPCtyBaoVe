import { generateSlots } from "@/lib/domain/patrol";
import type {
  AccessLink, ActionItem, AppUser, AuditEntry, Branch, ChecklistTemplate, ConductRecord, CourseEnrollment, Customer, CustomerContact, DailyReport,
  Employee, EmployeeContact, EmployeeDocument, ISODate, Incident, LaborContract, Lesson, LessonProgress, OutboxMessage, PatrolPoint, PatrolSchedule, PatrolSlot,
  PatrolSubmission, ProfileExport, Project, ProjectSite, Qualification, Quiz, QuizAttempt, Site, SiteAssignment,
  SurveyInvitation, SurveyResponse, SurveySchedule, SurveyTemplate, TrainingCourse, TrainingPath, WeeklyReport, WeeklyReportTemplate,
  AttendanceRecord, CompanySettings, ContractDocument, ContractReminder, ContractTemplate, Holiday, LeaveRequest, PayComponent, PayFormula,
  PayRateRecord, PayrollAdjustment, PayrollPeriod, Payslip, Roster, ServiceContract, ShiftAssignment, ShiftSwapRequest, ShiftTemplate, StaffingRequirement,
} from "@/lib/domain/types";
import type { DailyReportData } from "@/lib/data/reports";
import { createSeedData } from "./seed";

export interface StoredContractFile { name: string; mime: string; bytes: Buffer }

export interface Db {
  now: Date | null; seq: number;
  branches: Branch[]; customers: Customer[]; contacts: CustomerContact[]; projects: Project[]; sites: Site[]; projectSites: ProjectSite[];
  employees: Employee[]; employeeContacts: EmployeeContact[]; qualifications: Qualification[]; documents: EmployeeDocument[];
  assignments: SiteAssignment[]; conduct: ConductRecord[]; laborContracts: LaborContract[];
  users: AppUser[]; patrolPoints: PatrolPoint[]; checklists: ChecklistTemplate[]; schedules: PatrolSchedule[];
  slots: PatrolSlot[]; slotDates: Set<string>; submissions: PatrolSubmission[]; incidents: Incident[];
  dailyReports: DailyReport[]; accessLinks: AccessLink[]; audit: AuditEntry[]; exports: ProfileExport[];
  /** Số liệu báo cáo chốt lúc duyệt, theo id báo cáo (báo cáo seed đã duyệt không có bản chốt: tính từ dữ liệu, vốn đã bị khóa nộp) */
  reportSnapshots: Record<string, DailyReportData>;
  // Đợt 2
  actionItems: ActionItem[]; weeklyTemplates: WeeklyReportTemplate[]; weeklyReports: WeeklyReport[];
  trainingPaths: TrainingPath[]; trainingCourses: TrainingCourse[]; lessons: Lesson[]; quizzes: Quiz[];
  enrollments: CourseEnrollment[]; lessonProgress: LessonProgress[]; quizAttempts: QuizAttempt[];
  surveyTemplates: SurveyTemplate[]; surveySchedules: SurveySchedule[]; surveyInvitations: SurveyInvitation[]; surveyResponses: SurveyResponse[];
  outbox: OutboxMessage[];
  // Đợt 3
  shiftTemplates: ShiftTemplate[]; staffing: StaffingRequirement[]; rosters: Roster[]; shiftAssignments: ShiftAssignment[];
  leaveRequests: LeaveRequest[]; swapRequests: ShiftSwapRequest[]; holidays: Holiday[]; attendance: AttendanceRecord[];
  payRates: PayRateRecord[]; payFormulas: PayFormula[]; payComponents: PayComponent[]; payrollPeriods: PayrollPeriod[];
  payrollAdjustments: PayrollAdjustment[]; payslips: Payslip[];
  serviceContracts: ServiceContract[]; contractDocuments: ContractDocument[]; contractTemplates: ContractTemplate[]; contractReminders: ContractReminder[];
  contractFiles: Record<string, StoredContractFile>;
  userPasswords: Record<string, string>;
  settings: { company: CompanySettings };
}

const g = globalThis as unknown as { __weberpDb?: Db };

export function getDb(): Db {
  if (!g.__weberpDb) {
    const db = createSeedData({ now: new Date() });
    db.now = null;
    g.__weberpDb = db;
  }
  return g.__weberpDb;
}

export function setDb(db: Db): void {
  g.__weberpDb = db;
}

export function resetDb(opts: { now?: string | null } = {}): Db {
  const fixed = opts.now ? new Date(opts.now) : null;
  const db = createSeedData({ now: fixed ?? new Date() });
  db.now = fixed;
  g.__weberpDb = db;
  return db;
}

export function getNow(): Date {
  return getDb().now ?? new Date();
}

export function setNow(iso: string | null): void {
  getDb().now = iso ? new Date(iso) : null;
}

export function nextId(prefix: string): string {
  const db = getDb();
  db.seq += 1;
  return `${prefix}-${db.seq}`;
}

/** Sinh ô cho mọi lịch vào ngày `date` (một lần mỗi ngày; luật I4 trong generateSlots: không sinh trước effectiveFrom/createdAt) */
export function ensureSlotsFor(date: ISODate, db: Db = getDb()): void {
  if (db.slotDates.has(date)) return;
  for (const sch of db.schedules) db.slots.push(...generateSlots(sch, date));
  db.slotDates.add(date);
}
