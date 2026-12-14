import { addDays, toIsoVn, toVnDate, vnDateTime } from "@/lib/domain/time";
import { generateSlots } from "@/lib/domain/patrol";
import type {
  AppUser, ChecklistTemplate, Employee, EmployeeDocument, PatrolPoint, PatrolSchedule, PatrolSubmission, Qualification, SiteAssignment,
} from "@/lib/domain/types";
import { DEMO_SEED, DEMO_TOKENS, IDS } from "./fixtures";
import { DAN_TOC, DEM_NAM, DEM_NU, HO, KHEN_THUONG, KY_LUAT, NHOM_MAU, TEN_NAM, TEN_NU, TINH } from "./names";
import { placeholderPhoto, sha256Hex } from "./photo";
import { createRng } from "./prng";
import { seedDot2, type LegacyCourseResult } from "./seed-dot2";
import { seedDot3 } from "./seed-dot3";
import { COMPANY } from "@/lib/domain/company";
import type { Db } from "./store";

const pad = (n: number, w = 4) => String(n).padStart(w, "0");

export function createSeedData(opts: { seed?: number; now: Date }): Db {
  const rng = createRng(opts.seed ?? DEMO_SEED);
  const now = opts.now;
  const today = toVnDate(now);
  const yesterday = addDays(today, -1);
  const S = IDS.sites;
  // Seed chỉ có ô/bài nộp cho hôm qua và hôm nay → lịch seed coi như tạo từ đầu ngày sớm nhất có dữ liệu,
  // để ngày trước đó không sinh ô "bỏ sót" giả khi xem lưới hoặc tính khoảng 7/30 ngày (Ruling F-4)
  const SEED_SLOT_DATES = [yesterday, today];
  const seedFrom = toIsoVn(vnDateTime(SEED_SLOT_DATES[0]!, "00:00"));

  const db: Db = {
    now, seq: 1000,
    branches: [
      { id: IDS.branches.hn, code: "HN", name: "Chi nhánh Hà Nội", address: "Cầu Giấy, Hà Nội", phone: "024 0000 0001", active: true },
      { id: IDS.branches.hcm, code: "HCM", name: "Chi nhánh TP. Hồ Chí Minh", address: "Quận 3, TP. Hồ Chí Minh", phone: "028 0000 0002", active: true },
    ],
    customers: [
      { id: "c-01", code: "KH01", name: "An Phú Land (demo)", taxCode: "0100000001", address: "Hà Nội", branchId: IDS.branches.hn, status: "active" },
      { id: "c-02", code: "KH02", name: "Hòa Bình Mart (demo)", taxCode: "0100000002", address: "Hà Nội", branchId: IDS.branches.hn, status: "active" },
      { id: "c-03", code: "KH03", name: "Trường Quốc tế Ánh Dương (demo)", taxCode: "0300000003", address: "TP. Hồ Chí Minh", branchId: IDS.branches.hcm, status: "active" },
    ],
    contacts: [
      { id: "cc-01", customerId: "c-01", fullName: "Trần Minh Khôi", jobTitle: "Trưởng ban quản lý tòa nhà", email: "khoi.tran@example.com", phone: "0910000001", receiveDailyReport: true, receiveSurvey: true },
      { id: "cc-02", customerId: "c-02", fullName: "Lê Thu Hà", jobTitle: "Giám đốc vận hành", email: "ha.le@example.com", phone: "0910000002", receiveDailyReport: true, receiveSurvey: true },
      { id: "cc-03", customerId: "c-03", fullName: "Phạm Quốc Bảo", jobTitle: "Trưởng phòng hành chính", email: "bao.pham@example.com", phone: "0910000003", receiveDailyReport: true, receiveSurvey: false },
    ],
    projects: [
      { id: IDS.projects.p1, code: "DA01", customerId: "c-01", branchId: IDS.branches.hn, name: "Bảo vệ tòa nhà An Phú 2026", serviceType: "Tòa nhà, căn hộ", startDate: "2026-01-01", endDate: "2026-12-31", status: "active" },
      { id: IDS.projects.p2, code: "DA02", customerId: "c-02", branchId: IDS.branches.hn, name: "Bảo vệ chuỗi siêu thị Hòa Bình", serviceType: "Siêu thị", startDate: "2026-01-01", endDate: null, status: "active" },
      { id: IDS.projects.p3, code: "DA03", customerId: "c-03", branchId: IDS.branches.hcm, name: "Bảo vệ trường Ánh Dương", serviceType: "Trường học", startDate: "2026-01-01", endDate: null, status: "active" },
    ],
    sites: [
      { id: S.s1, code: "S01", customerId: "c-01", branchId: IDS.branches.hn, name: "An Phú Tower (demo)", address: "Cầu Giấy, Hà Nội", lat: 21.03, lng: 105.79, status: "active" },
      { id: S.s2, code: "S02", customerId: "c-01", branchId: IDS.branches.hn, name: "An Phú Riverside (demo)", address: "Long Biên, Hà Nội", lat: 21.04, lng: 105.88, status: "active" },
      { id: S.s3, code: "S03", customerId: "c-02", branchId: IDS.branches.hn, name: "Hòa Bình Mart Cầu Giấy (demo)", address: "Cầu Giấy, Hà Nội", lat: 21.03, lng: 105.8, status: "active" },
      { id: S.s4, code: "S04", customerId: "c-02", branchId: IDS.branches.hcm, name: "Hòa Bình Mart Quận 7 (demo)", address: "Quận 7, TP. Hồ Chí Minh", lat: 10.73, lng: 106.72, status: "active" },
      { id: S.s5, code: "S05", customerId: "c-03", branchId: IDS.branches.hcm, name: "Trường Ánh Dương (demo)", address: "Thủ Đức, TP. Hồ Chí Minh", lat: 10.85, lng: 106.77, status: "active" },
    ],
    projectSites: [
      { projectId: IDS.projects.p1, siteId: S.s1, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p1, siteId: S.s2, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p2, siteId: S.s3, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p2, siteId: S.s4, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p3, siteId: S.s5, fromDate: "2026-01-01", toDate: null },
    ],
    employees: [], employeeContacts: [], qualifications: [], documents: [], assignments: [], conduct: [], laborContracts: [],
    users: [], patrolPoints: [], checklists: [], schedules: [], slots: [], slotDates: new Set(), submissions: [], incidents: [],
    dailyReports: [], accessLinks: [], audit: [], exports: [], reportSnapshots: {},
    actionItems: [], weeklyTemplates: [], weeklyReports: [], trainingPaths: [], trainingCourses: [], lessons: [], quizzes: [],
    enrollments: [], lessonProgress: [], quizAttempts: [], surveyTemplates: [], surveySchedules: [], surveyInvitations: [], surveyResponses: [],
    outbox: [],
    shiftTemplates: [], staffing: [], rosters: [], shiftAssignments: [], leaveRequests: [], swapRequests: [], holidays: [], attendance: [],
    payRates: [], payFormulas: [], payComponents: [], payrollPeriods: [], payrollAdjustments: [], payslips: [],
    serviceContracts: [], contractDocuments: [], contractTemplates: [], contractReminders: [], contractFiles: {}, userPasswords: {},
    settings: { company: { ...COMPANY, defaultGraceMinutes: 10 } },
  };
  // Kết quả khóa học của Đợt 1: vẫn sinh ở đây (giữ nguyên thứ tự gọi RNG), seedDot2 chuyển thành CourseEnrollment (Q14)
  const legacyResults: LegacyCourseResult[] = [];

  const projectOf = (siteId: string) => db.projectSites.find((ps) => ps.siteId === siteId)!.projectId;
  const branchOf = (siteId: string) => db.sites.find((s) => s.id === siteId)!.branchId;
  const randDate = (fromYear: number, toYear: number) => `${rng.int(fromYear, toYear)}-${pad(rng.int(1, 12), 2)}-${pad(rng.int(1, 28), 2)}`;

  // --- Nhân viên: 5 mục tiêu × (1 chỉ huy + 6 bảo vệ) = 35, + 5 văn phòng
  const siteIds = Object.values(S);
  const plan: { siteId: string | null; role: "commander" | "guard" | "office"; title: string }[] = [];
  for (const siteId of siteIds) {
    plan.push({ siteId, role: "commander", title: "Chỉ huy mục tiêu" });
    for (let i = 0; i < 6; i++) plan.push({ siteId, role: "guard", title: "Nhân viên bảo vệ" });
  }
  // Đảm bảo NV0002–NV0005 là bảo vệ để các ca kiểm thử tuân thủ có nghĩa: thứ tự trên đã cho NV0002..NV0007 là bảo vệ s-01
  for (const title of ["Chuyên viên nhân sự", "Kế toán tiền lương", "Quản lý chi nhánh Hà Nội", "Quản lý chi nhánh HCM", "Điều phối viên"]) plan.push({ siteId: null, role: "office", title });

  plan.forEach((p, idx) => {
    const n = idx + 1;
    const male = p.role !== "office" || rng.chance(0.5);
    const fullName = `${rng.pick(HO)} ${male ? rng.pick(DEM_NAM) : rng.pick(DEM_NU)} ${male ? rng.pick(TEN_NAM) : rng.pick(TEN_NU)}`;
    const id = `e-${pad(n)}`;
    const branchId = p.siteId ? branchOf(p.siteId) : n % 2 ? IDS.branches.hn : IDS.branches.hcm;
    const hireDate = randDate(2018, 2025);
    const province = rng.pick(TINH);
    const e: Employee = {
      id, code: `NV${pad(n)}`, userId: null, branchId, fullName, gender: male ? "male" : "female",
      dob: randDate(1975, 2003), birthPlace: province, hometown: rng.pick(TINH), ethnicity: rng.pick(DAN_TOC), nationality: "Việt Nam",
      idNumber: `999${pad(rng.int(0, 999_999_999), 9)}`, idIssueDate: randDate(2021, 2024), idIssuePlace: "Cục CS QLHC về TTXH",
      socialInsuranceNo: `79${pad(rng.int(0, 99_999_999), 8)}`, phone: `09${pad(rng.int(0, 99_999_999), 8)}`, email: p.role === "office" ? `nv${pad(n)}@example.com` : null,
      permanentAddress: `${province}`, currentAddress: branchId === IDS.branches.hn ? "Hà Nội" : "TP. Hồ Chí Minh",
      educationLevel: rng.pick(["lower_secondary", "upper_secondary", "upper_secondary", "vocational", "college"] as const),
      professionalLevel: p.role === "office" ? "Cử nhân" : null,
      heightCm: rng.int(158, 182), weightKg: rng.int(52, 85), bloodType: rng.pick(NHOM_MAU), healthCheckDate: randDate(2025, 2026),
      photoUrl: null, jobTitle: p.title, hireDate, terminationDate: null, terminationReason: null, status: "active",
    };
    if (e.code === "NV0034") Object.assign(e, { status: "terminated", terminationDate: "2026-10-31", terminationReason: "Nghỉ việc theo nguyện vọng" });
    if (e.code === "NV0035") e.status = "on_leave";
    if (e.code === "NV0004") e.healthCheckDate = null;
    db.employees.push(e);

    db.employeeContacts.push(
      { id: `ec-${n}-1`, employeeId: id, kind: "emergency", relation: male ? "Vợ" : "Chồng", fullName: `${rng.pick(HO)} ${rng.pick(DEM_NU)} ${rng.pick(TEN_NU)}`, birthYear: null, occupation: null, phone: `09${pad(rng.int(0, 99_999_999), 8)}`, address: null },
      { id: `ec-${n}-2`, employeeId: id, kind: "family", relation: "Bố", fullName: `${e.fullName.split(" ")[0]} ${rng.pick(DEM_NAM)} ${rng.pick(TEN_NAM)}`, birthYear: rng.int(1945, 1970), occupation: "Làm ruộng", phone: null, address: e.hometown },
      { id: `ec-${n}-3`, employeeId: id, kind: "family", relation: "Mẹ", fullName: `${rng.pick(HO)} Thị ${rng.pick(TEN_NU)}`, birthYear: rng.int(1948, 1972), occupation: "Nội trợ", phone: null, address: e.hometown },
    );

    if (p.role !== "office") {
      const issue = randDate(2022, 2025);
      let expiry = `${Number(issue.slice(0, 4)) + 5}${issue.slice(4)}`;
      if (e.code === "NV0002") expiry = addDays(today, 20);
      if (e.code === "NV0003") expiry = addDays(today, -10);
      const q: Qualification = { id: `q-${n}-nvbv`, employeeId: id, qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: `NVBV-${pad(n, 5)}`, issuer: "Phòng PC06", issueDate: issue, expiryDate: expiry };
      db.qualifications.push(q);
    }
    if (rng.chance(0.3)) db.qualifications.push({ id: `q-${n}-pccc`, employeeId: id, qualType: "certificate", name: "Chứng nhận huấn luyện PCCC", docNo: null, issuer: "Cảnh sát PCCC", issueDate: randDate(2023, 2025), expiryDate: null });

    const docs: EmployeeDocument[] = [{ id: `d-${n}-cccd`, employeeId: id, docType: "id_card", docNo: e.idNumber, issueDate: e.idIssueDate, expiryDate: null, fileName: `cccd-${e.code}.pdf` }];
    if (e.code !== "NV0004") docs.push({ id: `d-${n}-sk`, employeeId: id, docType: "health_check", docNo: null, issueDate: e.healthCheckDate, expiryDate: null, fileName: `kham-suc-khoe-${e.code}.pdf` });
    if (e.code !== "NV0005") docs.push({ id: `d-${n}-lltp`, employeeId: id, docType: "judicial_record", docNo: null, issueDate: randDate(2023, 2025), expiryDate: null, fileName: `ly-lich-tu-phap-${e.code}.pdf` });
    db.documents.push(...docs);

    db.laborContracts.push({
      id: `lc-${n}`, employeeId: id, contractNo: `${pad(n, 3)}/2025/HĐLĐ`, laborType: rng.chance(0.6) ? "definite" : "indefinite",
      signedDate: hireDate, effectiveFrom: hireDate, effectiveTo: null, status: e.status === "terminated" ? "terminated" : "active", noticeDays: 30,
    });

    if (p.siteId) {
      const a: SiteAssignment = { id: `sa-${n}`, employeeId: id, siteId: p.siteId, projectId: projectOf(p.siteId), assignmentRole: p.role === "commander" ? "commander" : "guard", startDate: "2026-01-01", endDate: null, note: null };
      if (e.status !== "terminated") db.assignments.push(a);
      if (rng.chance(0.4)) {
        const other = rng.pick(siteIds.filter((s) => s !== p.siteId));
        db.assignments.push({ id: `sa-${n}-old`, employeeId: id, siteId: other, projectId: projectOf(other), assignmentRole: "guard", startDate: "2025-03-01", endDate: "2025-12-31", note: "Điều động theo nhu cầu" });
      }
    }

    for (const code of ["VH01", "KL01", "NV01"] as const) {
      const done = rng.chance(0.75);
      const score = done ? rng.int(55, 100) : null;
      legacyResults.push({ id: `cr-${n}-${code}`, employeeId: id, courseCode: code, completedAt: done ? randDate(2025, 2026) : null, bestScore: score, passed: score !== null && score >= 70 });
    }
  });

  // Đảm bảo NV0034 (đã nghỉ việc) không làm mục tiêu nào thiếu người: thay bằng một assignment cho NV0036 (văn phòng) nếu cần
  for (const site of db.sites) {
    const guards = db.assignments.filter((a) => a.siteId === site.id && a.endDate === null && a.assignmentRole === "guard");
    if (guards.length < 6) {
      const spare = db.employees.find((e) => e.code === "NV0040")!;
      spare.jobTitle = "Nhân viên bảo vệ";
      spare.branchId = site.branchId;
      db.assignments.push({ id: `sa-fill-${site.id}`, employeeId: spare.id, siteId: site.id, projectId: projectOf(site.id), assignmentRole: "guard", startDate: "2026-11-01", endDate: null, note: "Bổ sung thay người nghỉ việc" });
      db.qualifications.push({ id: `q-fill-nvbv`, employeeId: spare.id, qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: "NVBV-00040", issuer: "Phòng PC06", issueDate: "2024-05-10", expiryDate: "2029-05-10" });
    }
  }

  for (let i = 0; i < 6; i++) {
    const e = rng.pick(db.employees);
    db.conduct.push({ id: `cd-r-${i}`, employeeId: e.id, kind: "reward", eventDate: randDate(2024, 2026), title: rng.pick(KHEN_THUONG), description: "Theo đề xuất của chỉ huy mục tiêu", decisionNo: `${pad(i + 1, 2)}/2026/QĐ-KT`, siteId: db.assignments.find((a) => a.employeeId === e.id)?.siteId ?? null });
  }
  for (let i = 0; i < 3; i++) {
    const e = rng.pick(db.employees);
    db.conduct.push({ id: `cd-d-${i}`, employeeId: e.id, kind: "discipline", eventDate: randDate(2024, 2026), title: rng.pick(KY_LUAT), description: "Khiển trách bằng văn bản", decisionNo: `${pad(i + 1, 2)}/2026/QĐ-KL`, siteId: db.assignments.find((a) => a.employeeId === e.id)?.siteId ?? null });
  }

  // --- Người dùng
  const empAt = (siteId: string, role: "commander" | "guard") => db.assignments.find((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === role)!.employeeId;
  const users: AppUser[] = [
    { id: IDS.users.admin, username: "admin", displayName: "Quản trị hệ thống", role: "admin", scope: { type: "company" }, employeeId: null, status: "active", lastLoginAt: null },
    { id: IDS.users.managerHn, username: "quanly.hn", displayName: "Quản lý CN Hà Nội", role: "branch_manager", scope: { type: "branch", branchId: IDS.branches.hn }, employeeId: null, status: "active", lastLoginAt: null },
    { id: IDS.users.hr, username: "nhansu", displayName: "Phòng Nhân sự", role: "hr", scope: { type: "company" }, employeeId: null, status: "active", lastLoginAt: null },
    { id: IDS.users.accountant, username: "ketoan", displayName: "Phòng Kế toán", role: "accountant", scope: { type: "company" }, employeeId: null, status: "active", lastLoginAt: null },
    { id: IDS.users.commanderS1, username: "chihuy.s01", displayName: "", role: "site_commander", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "commander"), status: "active", lastLoginAt: null },
    { id: IDS.users.guardS1, username: "baove.s01", displayName: "", role: "guard", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "guard"), status: "active", lastLoginAt: null },
    { id: IDS.users.guardS4, username: "baove.s04", displayName: "", role: "guard", scope: { type: "site", siteId: S.s4 }, employeeId: empAt(S.s4, "guard"), status: "active", lastLoginAt: null },
  ];
  for (const u of users) {
    if (!u.employeeId) continue;
    const e = db.employees.find((x) => x.id === u.employeeId)!;
    u.displayName = e.fullName;
    e.userId = u.id;
  }
  db.users = users;

  // --- Tuần tra
  const checklist: ChecklistTemplate = {
    id: "ck-01", name: "Checklist tuần tra cơ bản", version: 1,
    items: [
      { id: "ci-1", seq: 1, content: "Cửa/cổng đã khóa đúng quy định", required: true },
      { id: "ci-2", seq: 2, content: "Không có người lạ hoặc hành vi đáng ngờ", required: true },
      { id: "ci-3", seq: 3, content: "Không có dấu hiệu cháy, chập điện, rò rỉ", required: true },
      { id: "ci-4", seq: 4, content: "Thiết bị PCCC nguyên vẹn", required: false },
    ],
  };
  db.checklists.push(checklist);
  const pointNames = ["Cổng chính", "Bãi xe", "Kho/hầm kỹ thuật", "Hành lang tầng 1"];
  db.sites.forEach((site, si) => {
    pointNames.forEach((name, pi) => {
      const pt: PatrolPoint = { id: `pt-${si + 1}-${pi + 1}`, siteId: site.id, code: `${site.code}-P${pi + 1}`, name, instruction: `Kiểm tra ${name.toLowerCase()}, chụp toàn cảnh khu vực.`, active: true };
      db.patrolPoints.push(pt);
      const base = { projectId: projectOf(site.id), siteId: site.id, patrolPointId: pt.id, checklistTemplateId: checklist.id, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], graceMinutes: 10, minPhotos: 1, effectiveFrom: "2026-01-01", effectiveTo: null, createdAt: seedFrom };
      const schedules: PatrolSchedule[] = [
        { ...base, id: `sch-${pt.id}-dem`, windowStart: "22:00", windowEnd: "06:00", intervalMinutes: 60 },
        { ...base, id: `sch-${pt.id}-ngay`, windowStart: "06:00", windowEnd: "22:00", intervalMinutes: 120 },
      ];
      db.schedules.push(...schedules);
    });
  });

  for (const date of SEED_SLOT_DATES) {
    for (const sch of db.schedules) db.slots.push(...generateSlots(sch, date));
    db.slotDates.add(date);
  }

  let subSeq = 0;
  for (const slot of db.slots) {
    if (Date.parse(slot.graceUntil) >= now.getTime()) continue;
    const r = rng.next();
    if (r >= 0.95) continue; // bỏ sót
    const guards = db.assignments.filter((a) => a.siteId === slot.siteId && a.endDate === null);
    const by = rng.pick(guards).employeeId;
    const late = r >= 0.85 && r < 0.92;
    const unsafe = r >= 0.92;
    const capturedMs = late
      ? Date.parse(slot.dueAt) + rng.int(1, 9) * 60_000
      : Date.parse(slot.opensAt) + rng.int(5, 55) * ((Date.parse(slot.dueAt) - Date.parse(slot.opensAt)) / 60);
    const captured = new Date(capturedMs);
    const point = db.patrolPoints.find((p) => p.id === slot.patrolPointId)!;
    const photo = placeholderPhoto(`${point.code} · ${toIsoVn(captured).slice(0, 16).replace("T", " ")}`, 150 + (subSeq % 60));
    const sub: PatrolSubmission = {
      id: `ps-${++subSeq}`, slotId: slot.id, employeeId: by, capturedAtDevice: toIsoVn(captured),
      receivedAtServer: toIsoVn(new Date(capturedMs + rng.int(5, 90) * 1000)),
      overallResult: unsafe ? "unsafe" : "safe", note: unsafe ? "Phát hiện cửa kho không khóa, đã khóa lại và báo chỉ huy." : null,
      photoHashes: [sha256Hex(photo)], photoUrls: [photo],
      answers: checklist.items.map((it) => ({ itemId: it.id, result: unsafe && it.id === "ci-1" ? "unsafe" : "safe" })),
      nearDuplicate: false,
    };
    db.submissions.push(sub);
    if (unsafe) {
      db.incidents.push({ id: `inc-${subSeq}`, siteId: slot.siteId, projectId: slot.projectId, submissionId: sub.id, reportedBy: by, occurredAt: sub.capturedAtDevice, severity: "medium", incidentType: "Không an toàn khi tuần tra", description: sub.note!, status: rng.chance(0.5) ? "open" : "resolved" });
    }
  }

  // --- Báo cáo ngày hôm qua và link KH
  for (const site of db.sites) {
    db.dailyReports.push({
      id: `dr-${site.code}-${yesterday}`, siteId: site.id, projectId: projectOf(site.id), reportDate: yesterday,
      status: site.id === S.s1 ? "approved" : "draft", approvedBy: site.id === S.s1 ? IDS.users.managerHn : null,
      approvedAt: site.id === S.s1 ? toIsoVn(new Date(now.getTime() - 12 * 3_600_000)) : null,
      commanderNote: site.id === S.s1 ? "Ca trực ổn định, đã xử lý 1 cửa kho chưa khóa." : null,
    });
  }
  const contactOf = (siteId: string) => db.contacts.find((c) => c.customerId === db.sites.find((s) => s.id === siteId)!.customerId)!.id;
  const link = (token: string, siteId: string, expiresInDays: number, revoked: boolean) => ({
    id: `al-${siteId}`, tokenHash: sha256Hex(token), purpose: "daily_report" as const, customerContactId: contactOf(siteId), projectId: projectOf(siteId), siteId,
    reportDate: yesterday, expiresAt: toIsoVn(new Date(now.getTime() + expiresInDays * 86_400_000)), revokedAt: revoked ? toIsoVn(new Date(now.getTime() - 3_600_000)) : null,
  });
  db.accessLinks.push(link(DEMO_TOKENS.s1Yesterday, S.s1, 7, false), link(DEMO_TOKENS.s3Revoked, S.s3, 7, true), link(DEMO_TOKENS.s2Expired, S.s2, -1, false));

  seedDot2(db, { now, legacyResults });
  seedDot3(db, now);
  return db;
}
