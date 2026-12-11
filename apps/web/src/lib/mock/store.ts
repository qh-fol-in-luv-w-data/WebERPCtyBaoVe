import { generateSlots } from "@/lib/domain/patrol";
import type {
  AccessLink, AppUser, AuditEntry, Branch, ChecklistTemplate, ConductRecord, CourseResult, Customer, CustomerContact, DailyReport,
  Employee, EmployeeContact, EmployeeDocument, ISODate, Incident, LaborContract, PatrolPoint, PatrolSchedule, PatrolSlot,
  PatrolSubmission, ProfileExport, Project, ProjectSite, Qualification, Site, SiteAssignment,
} from "@/lib/domain/types";
import type { DailyReportData } from "@/lib/data/reports";
import { createSeedData } from "./seed";

export interface Db {
  now: Date | null; seq: number;
  branches: Branch[]; customers: Customer[]; contacts: CustomerContact[]; projects: Project[]; sites: Site[]; projectSites: ProjectSite[];
  employees: Employee[]; employeeContacts: EmployeeContact[]; qualifications: Qualification[]; documents: EmployeeDocument[];
  assignments: SiteAssignment[]; conduct: ConductRecord[]; laborContracts: LaborContract[]; courseResults: CourseResult[];
  users: AppUser[]; patrolPoints: PatrolPoint[]; checklists: ChecklistTemplate[]; schedules: PatrolSchedule[];
  slots: PatrolSlot[]; slotDates: Set<string>; submissions: PatrolSubmission[]; incidents: Incident[];
  dailyReports: DailyReport[]; accessLinks: AccessLink[]; audit: AuditEntry[]; exports: ProfileExport[];
  /** Số liệu báo cáo chốt lúc duyệt, theo id báo cáo (báo cáo seed đã duyệt không có bản chốt: tính từ dữ liệu, vốn đã bị khóa nộp) */
  reportSnapshots: Record<string, DailyReportData>;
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
