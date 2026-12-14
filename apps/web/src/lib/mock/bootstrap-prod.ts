import { hashUserPassword } from "@/lib/data/auth";
import { COMPANY } from "@/lib/domain/company";
import { toIsoVn } from "@/lib/domain/time";
import type { Db } from "./store";

export function createProductionBootstrapData(opts: {
  now?: Date;
  adminUsername?: string;
  adminPassword?: string;
} = {}): Db {
  const now = opts.now ?? new Date();
  const username = (opts.adminUsername ?? process.env.BOOTSTRAP_ADMIN_USERNAME ?? "admin").trim() || "admin";
  const password = opts.adminPassword ?? process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "Admin@2026";
  const adminId = "u-admin";
  const hqBranchId = "br-hq";

  return {
    now: null,
    seq: 100,
    branches: [
      {
        id: hqBranchId,
        code: "HQ",
        name: "Trụ sở chính",
        address: "TP. Hồ Chí Minh",
        phone: COMPANY.hotline,
        active: true,
      },
    ],
    customers: [],
    contacts: [],
    projects: [],
    sites: [],
    projectSites: [],
    employees: [],
    employeeContacts: [],
    qualifications: [],
    documents: [],
    assignments: [],
    conduct: [],
    laborContracts: [],
    users: [
      {
        id: adminId,
        username,
        displayName: "Quản trị hệ thống",
        role: "admin",
        scope: { type: "company" },
        employeeId: null,
        status: "active",
        lastLoginAt: null,
      },
    ],
    patrolPoints: [],
    checklists: [],
    schedules: [],
    slots: [],
    slotDates: new Set(),
    submissions: [],
    incidents: [],
    dailyReports: [],
    accessLinks: [],
    audit: [
      {
        id: "au-init",
        occurredAt: toIsoVn(now),
        userId: adminId,
        action: "system.bootstrap",
        entityType: "system",
        entityId: "001",
        summary: "Khởi tạo cơ sở dữ liệu sản xuất",
        before: null,
        after: { branch: "HQ", admin: username },
      },
    ],
    exports: [],
    reportSnapshots: {},
    actionItems: [],
    weeklyTemplates: [],
    weeklyReports: [],
    trainingPaths: [],
    trainingCourses: [],
    lessons: [],
    quizzes: [],
    enrollments: [],
    lessonProgress: [],
    quizAttempts: [],
    surveyTemplates: [],
    surveySchedules: [],
    surveyInvitations: [],
    surveyResponses: [],
    outbox: [],
    shiftTemplates: [
      { id: "st-day", code: "CA_NGAY", name: "Ca ngày", startTime: "06:00", endTime: "18:00", breakMinutes: 60, isOvernight: false, active: true },
      { id: "st-night", code: "CA_DEM", name: "Ca đêm", startTime: "18:00", endTime: "06:00", breakMinutes: 60, isOvernight: true, active: true },
    ],
    staffing: [],
    rosters: [],
    shiftAssignments: [],
    leaveRequests: [],
    swapRequests: [],
    holidays: [],
    attendance: [],
    payRates: [],
    payFormulas: [],
    payComponents: [],
    payrollPeriods: [],
    payrollAdjustments: [],
    payslips: [],
    serviceContracts: [],
    contractDocuments: [],
    contractTemplates: [],
    contractReminders: [],
    contractFiles: {},
    userPasswords: {
      [adminId]: hashUserPassword(password),
    },
    settings: {
      company: {
        ...COMPANY,
        defaultGraceMinutes: 10,
      },
    },
  };
}
