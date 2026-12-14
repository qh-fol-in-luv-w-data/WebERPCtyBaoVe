export type ID = string;
export type ISODate = string;      // "yyyy-MM-dd" (ngày theo giờ VN)
export type ISODateTime = string;  // ISO 8601 có offset, ví dụ "2026-12-10T21:30:00+07:00" hoặc ...Z

export type RoleCode = "admin" | "branch_manager" | "hr" | "accountant" | "site_commander" | "guard";
export type ScopeType = "company" | "branch" | "site";
export interface Scope { type: ScopeType; branchId?: ID; siteId?: ID }

export interface Branch { id: ID; code: string; name: string; address: string; phone: string; active: boolean }
export interface Customer { id: ID; code: string; name: string; taxCode: string; address: string; branchId: ID; status: "active" | "inactive" }
export interface CustomerContact { id: ID; customerId: ID; fullName: string; jobTitle: string; email: string; phone: string; receiveDailyReport: boolean; receiveSurvey: boolean }
export interface Project { id: ID; code: string; customerId: ID; branchId: ID; name: string; serviceType: string; startDate: ISODate; endDate: ISODate | null; status: "planned" | "active" | "ended" }
export interface Site { id: ID; code: string; customerId: ID; branchId: ID; name: string; address: string; lat: number; lng: number; status: "active" | "inactive" }
export interface ProjectSite { projectId: ID; siteId: ID; fromDate: ISODate; toDate: ISODate | null }

export type EmployeeStatus = "active" | "on_leave" | "terminated";
export type EducationLevel = "primary" | "lower_secondary" | "upper_secondary" | "vocational" | "college" | "university";
export interface Employee {
  id: ID; code: string; userId: ID | null; branchId: ID;
  fullName: string; gender: "male" | "female"; dob: ISODate; birthPlace: string; hometown: string; ethnicity: string; nationality: string;
  idNumber: string; idIssueDate: ISODate; idIssuePlace: string; socialInsuranceNo: string | null;
  phone: string; email: string | null; permanentAddress: string; currentAddress: string;
  educationLevel: EducationLevel; professionalLevel: string | null;
  heightCm: number | null; weightKg: number | null; bloodType: string | null; healthCheckDate: ISODate | null;
  photoUrl: string | null; jobTitle: string; hireDate: ISODate; terminationDate: ISODate | null; terminationReason: string | null;
  status: EmployeeStatus;
}
export interface EmployeeContact { id: ID; employeeId: ID; kind: "emergency" | "family"; relation: string; fullName: string; birthYear: number | null; occupation: string | null; phone: string | null; address: string | null }
export type QualType = "security_guard_cert" | "degree" | "certificate";
export interface Qualification { id: ID; employeeId: ID; qualType: QualType; name: string; docNo: string | null; issuer: string; issueDate: ISODate; expiryDate: ISODate | null }
export type DocType = "id_card" | "health_check" | "judicial_record" | "cv_form" | "other";
export interface EmployeeDocument { id: ID; employeeId: ID; docType: DocType; docNo: string | null; issueDate: ISODate | null; expiryDate: ISODate | null; fileName: string }
export interface SiteAssignment { id: ID; employeeId: ID; siteId: ID; projectId: ID; assignmentRole: "guard" | "commander"; startDate: ISODate; endDate: ISODate | null; note: string | null }
export interface ConductRecord { id: ID; employeeId: ID; kind: "reward" | "discipline"; eventDate: ISODate; title: string; description: string; decisionNo: string | null; siteId: ID | null }
export interface LaborContract { id: ID; employeeId: ID; contractNo: string; laborType: "indefinite" | "definite" | "probation"; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; status: "active" | "expired" | "terminated"; noticeDays: number }
/** Kết quả khóa học để hiển thị (hồ sơ, lý lịch, sổ lao động): suy ra từ CourseEnrollment qua courseResultsOf (Q14), không lưu riêng */
export interface CourseResult { id: ID; employeeId: ID; courseCode: string; courseName: string; completedAt: ISODate | null; bestScore: number | null; passed: boolean }

export interface PatrolPoint { id: ID; siteId: ID; code: string; name: string; instruction: string; active: boolean }
export interface ChecklistItem { id: ID; seq: number; content: string; required: boolean }
export interface ChecklistTemplate { id: ID; name: string; version: number; items: ChecklistItem[] }
export interface PatrolSchedule {
  id: ID; projectId: ID; siteId: ID; patrolPointId: ID; checklistTemplateId: ID;
  daysOfWeek: number[];             // 0 = Chủ nhật … 6 = Thứ bảy
  windowStart: string; windowEnd: string; // "HH:mm"; windowEnd ≤ windowStart nghĩa là qua đêm
  intervalMinutes: number; graceMinutes: number; minPhotos: number;
  effectiveFrom: ISODate; effectiveTo: ISODate | null;
  /** Thời điểm tạo lịch: không sinh ô cho ngày trước đó và ô đến hạn trước đó. Lịch seed không có (coi như tạo từ đầu) */
  createdAt?: ISODateTime;
}
export type SlotStatus = "upcoming" | "on_time" | "late" | "missed" | "unsafe" | "pending_sync";
export interface PatrolSlot { id: ID; scheduleId: ID; patrolPointId: ID; siteId: ID; projectId: ID; slotDate: ISODate; opensAt: ISODateTime; dueAt: ISODateTime; graceUntil: ISODateTime }
export interface ChecklistAnswer { itemId: ID; result: "safe" | "unsafe"; note?: string }
export interface PatrolSubmission {
  id: ID; slotId: ID; employeeId: ID; capturedAtDevice: ISODateTime; receivedAtServer: ISODateTime | null;
  overallResult: "safe" | "unsafe"; note: string | null; photoHashes: string[]; photoUrls: string[]; answers: ChecklistAnswer[];
  nearDuplicate: boolean;
  clientId?: string;        // mã lượt chụp do app sinh, để gửi lại từ hàng đợi không tạo bản trùng
  payloadHash?: string;     // SHA-256 nội dung ảnh lúc nộp: gửi lại cùng clientId mà khác ảnh/ô → CLIENT_ID_CONFLICT
  photoAHashes?: string[];  // aHash 8×8 (hex 16 ký tự) của từng ảnh, để gắn cờ ảnh gần giống
}
export interface Incident { id: ID; siteId: ID; projectId: ID; submissionId: ID | null; reportedBy: ID; occurredAt: ISODateTime; severity: "low" | "medium" | "high"; incidentType: string; description: string; status: "open" | "in_progress" | "resolved";
  /** Đợt 2 – báo từ web: tài khoản không gắn hồ sơ nhân viên thì reportedBy = "" và dùng reportedByUserId */
  reportedByUserId?: ID; details?: IncidentDetails; resolvedAt?: ISODateTime; resolution?: string;
}
/** Nội dung biên bản sự cố (Mẫu 1.9). attachments chỉ là tên tệp (NFR-10 hoãn) */
export interface IncidentDetails {
  patrolPointId: ID | null; narrative: string; personsInvolved: string; witnesses: string; damage: string;
  actionsTaken: string; authoritiesNotified: string; attachments: string[];
}
export interface DailyReport { id: ID; siteId: ID; projectId: ID; reportDate: ISODate; status: "draft" | "approved" | "sent"; approvedBy: ID | null; approvedAt: ISODateTime | null; commanderNote: string | null }
export interface AccessLink { id: ID; tokenHash: string; purpose: "daily_report" | "survey"; customerContactId: ID; projectId: ID; siteId: ID | null; reportDate: ISODate | null; expiresAt: ISODateTime; revokedAt: ISODateTime | null }
export interface AppUser { id: ID; username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null; status: "active" | "locked"; lastLoginAt: ISODateTime | null }
export interface AuditEntry { id: ID; occurredAt: ISODateTime; userId: ID | null; action: string; entityType: string; entityId: ID; summary: string; before: unknown; after: unknown }
export interface ProfileExport { id: ID; exportedBy: ID; customerId: ID; projectId: ID | null; employeeIds: ID[]; hiddenGroups: string[]; exportedAt: ISODateTime }

// ===== Đợt 2: việc cần xử lý (dùng chung cho sự cố, báo cáo tuần, khảo sát) =====
export type ActionSource = "incident" | "weekly_report" | "survey" | "manual";
/** pending_confirm chỉ dùng cho việc nguồn khảo sát: đã báo xong, chờ quản lý xác nhận (Q4) */
export type ActionStatus = "open" | "in_progress" | "pending_confirm" | "done" | "cancelled";
export interface ActionItem {
  id: ID; code: string; sourceType: ActionSource; incidentId: ID | null; weeklyReportId: ID | null; surveyAnswerId: ID | null;
  siteId: ID; projectId: ID | null; title: string; description: string; assigneeUserId: ID; createdBy: ID | null;
  createdAt: ISODateTime; dueDate: ISODate; status: ActionStatus; startedAt: ISODateTime | null; closedAt: ISODateTime | null;
  closedBy: ID | null; resolution: string | null; carriedFromId: ID | null;
  /** Người báo xong việc khảo sát; người này không tự xác nhận được, trừ quản trị */
  reportedBy: ID | null; reportedAt: ISODateTime | null;
  /** Lý do gần nhất quản lý trả việc về Đang xử lý */
  returnNote: string | null;
}

// ===== Đợt 2: báo cáo tuần =====
export type WeeklyItemType = "checkbox" | "text" | "number" | "rating";
export interface WeeklyTemplateItem { id: ID; seq: number; itemType: WeeklyItemType; content: string; required: boolean }
export interface WeeklyReportTemplate { id: ID; name: string; version: number; active: boolean; items: WeeklyTemplateItem[]; createdAt: ISODateTime }
export type WeeklyReportStatus = "draft" | "submitted" | "reviewed";
/** value: checkbox → "ok" | "not_ok"; number/rating → chuỗi số; text → nội dung. "" = chưa trả lời */
export interface WeeklyAnswer { itemId: ID; value: string; note: string }
export interface WeeklyBacklogEntry { actionItemId: ID; decision: "done" | "carry"; note: string }
/** Việc mới chỉ huy ghi trong báo cáo; lúc nộp mới thành ActionItem nguồn weekly_report */
export interface WeeklyNewItem { title: string; dueDate: ISODate }
export interface WeeklySummary { compliancePct: number | null; slotTotal: number; missed: number; unsafe: number; incidents: number; actionsOpened: number; actionsClosed: number }
export interface WeeklyReport {
  id: ID; siteId: ID; projectId: ID; templateId: ID; commanderId: ID; weekStart: ISODate; status: WeeklyReportStatus;
  answers: WeeklyAnswer[]; backlog: WeeklyBacklogEntry[]; newItems: WeeklyNewItem[]; recommendation: string; summary: WeeklySummary | null;
  /** Lần nộp đầu tiên: tính đúng hạn/trễ theo mốc này, không theo lần nộp lại sau khi bị trả */
  firstSubmittedAt: ISODateTime | null; submittedAt: ISODateTime | null; submittedBy: ID | null; reviewedAt: ISODateTime | null; reviewedBy: ID | null;
  reviewNote: string | null; returnedAt: ISODateTime | null;
}

// ===== Đợt 2: đào tạo =====
export type TrainingTarget = "new_hire" | "periodic" | "commander";
export interface TrainingPath { id: ID; name: string; description: string; target: TrainingTarget; active: boolean; courses: { courseId: ID; seq: number; required: boolean }[] }
export type CourseCategory = "company" | "culture" | "discipline" | "professional";
export type CourseStatus = "draft" | "published" | "archived";
export interface TrainingCourse { id: ID; code: string; name: string; category: CourseCategory; description: string; version: number; status: CourseStatus;
  /** Các phiên bản của một khóa chung familyId (= id của phiên bản 1). supersededById ≠ null: đã có bản mới hơn, chỉ còn phục vụ ghi danh cũ (Q15) */
  familyId: ID; supersededById: ID | null;
}
export type LessonType = "text" | "pdf" | "video" | "image";
export interface LessonFile { name: string; sizeKb: number; durationSec?: number }
export interface Lesson { id: ID; courseId: ID; seq: number; title: string; contentType: LessonType; body: string | null; file: LessonFile | null; imageUrl: string | null; minReadSeconds: number }
export type QuizType = "test" | "checklist";
export type QuestionType = "single" | "multi" | "true_false" | "checklist";
export interface QuizOption { id: ID; seq: number; content: string; isCorrect: boolean }
export interface QuizQuestion { id: ID; seq: number; questionType: QuestionType; content: string; points: number; options: QuizOption[] }
export interface Quiz { id: ID; courseId: ID; title: string; quizType: QuizType; passScore: number; maxAttempts: number; timeLimitMin: number | null; shuffleQuestions: boolean; questions: QuizQuestion[] }
export type EnrollmentStatus = "assigned" | "in_progress" | "passed" | "failed";
export interface CourseEnrollment {
  id: ID; employeeId: ID; courseId: ID; pathId: ID | null; source: "app" | "offline"; assignedAt: ISODateTime; assignedBy: ID | null;
  dueDate: ISODate | null; completedAt: ISODate | null; bestScore: number | null; passed: boolean; status: EnrollmentStatus;
}
export interface LessonProgress { enrollmentId: ID; lessonId: ID; openedAt: ISODateTime; completedAt: ISODateTime | null }
export interface QuizAnswer { questionId: ID; selectedOptionIds: ID[]; isCorrect: boolean; pointsAwarded: number }
export interface QuizAttempt {
  id: ID; enrollmentId: ID; quizId: ID; attemptNo: number; questionOrder: ID[]; startedAt: ISODateTime;
  submittedAt: ISODateTime | null; score: number | null; passed: boolean | null; late: boolean; answers: QuizAnswer[];
}

// ===== Đợt 2: khảo sát =====
export type SurveyQuestionType = "pass_fail" | "rating" | "text";
export interface SurveyQuestion { id: ID; seq: number; questionType: SurveyQuestionType; content: string; perSite: boolean; required: boolean }
export interface SurveyTemplate { id: ID; name: string; version: number; active: boolean; questions: SurveyQuestion[]; createdAt: ISODateTime }
export type SurveyTrigger = "periodic" | "project_end";
export type SurveyScope = "all" | "customer" | "project";
export interface SurveySchedule {
  id: ID; name: string; templateId: ID; triggerType: SurveyTrigger; dayOfMonth: number | null; scope: SurveyScope;
  customerId: ID | null; projectId: ID | null; responseDays: number; active: boolean; createdAt: ISODateTime; createdBy: ID | null;
}
export interface SurveyInvitation {
  id: ID; scheduleId: ID; templateId: ID; projectId: ID; customerContactId: ID; accessLinkId: ID; periodLabel: string;
  sentAt: ISODateTime; expiresAt: ISODateTime; status: "sent" | "answered" | "revoked";
}
export interface SurveyAnswer { id: ID; responseId: ID; questionId: ID; siteId: ID | null; pass: boolean | null; rating: number | null; comment: string }
export interface SurveyResponse { id: ID; invitationId: ID; submittedAt: ISODateTime; overallPass: boolean; generalComment: string; answers: SurveyAnswer[] }

// ===== Đợt 2: hộp thư đi giả (không gửi email thật) =====
export interface OutboxMessage {
  id: ID; kind: "survey_invitation" | "weekly_report_reminder" | "contract_reminder"; toName: string; toAddress: string; subject: string; body: string;
  linkPath: string | null; createdAt: ISODateTime; relatedType: "survey_invitation" | "weekly_report" | "service_contract" | "labor_contract"; relatedId: ID;
}

// ===== Đợt 3: phân ca =====
export interface ShiftTemplate { id: ID; code: string; name: string; startTime: string; endTime: string; breakMinutes: number; isOvernight: boolean; active: boolean }
export interface StaffingRequirement { id: ID; siteId: ID; shiftTemplateId: ID; daysOfWeek: number[]; headcount: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }
export type RosterStatus = "draft" | "published";
export interface Roster { id: ID; siteId: ID; weekStart: ISODate; status: RosterStatus; createdBy: ID; createdAt: ISODateTime; publishedBy: ID | null; publishedAt: ISODateTime | null }
export type AssignmentSource = "manual" | "copied" | "replacement" | "swap" | "auto";
export type AssignmentStatus = "planned" | "absent" | "replaced";
export interface ShiftAssignment {
  id: ID; rosterId: ID; siteId: ID; employeeId: ID; shiftTemplateId: ID; shiftDate: ISODate;
  plannedStart: ISODateTime; plannedEnd: ISODateTime; breakMinutes: number;
  source: AssignmentSource; status: AssignmentStatus; replacesAssignmentId: ID | null; absentAt: ISODateTime | null; replacedAt: ISODateTime | null; note: string;
}
export type LeaveType = "annual" | "sick" | "personal" | "unpaid";
export type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";
export interface LeaveRequest {
  id: ID; employeeId: ID; leaveType: LeaveType; startDate: ISODate; endDate: ISODate; reason: string; status: RequestStatus;
  createdAt: ISODateTime; decidedBy: ID | null; decidedAt: ISODateTime | null; decisionNote: string;
}
export type SwapStatus = "pending" | "accepted" | "approved" | "rejected" | "cancelled";
export interface ShiftSwapRequest {
  id: ID; fromAssignmentId: ID; requesterId: ID; toEmployeeId: ID; reason: string; status: SwapStatus; createdAt: ISODateTime;
  acceptedAt: ISODateTime | null; decidedBy: ID | null; decidedAt: ISODateTime | null; decisionNote: string;
}
export interface Holiday { date: ISODate; name: string }

// ===== Đợt 3: chấm công =====
export interface AttendanceMinutes { regular: number; night: number; overtime: number; holiday: number }
export type AttendanceStatus = "open" | "pending" | "time_approved" | "pay_approved" | "rejected";
export interface AttendanceRecord {
  id: ID; employeeId: ID; siteId: ID; shiftAssignmentId: ID | null; workDate: ISODate;
  checkInAt: ISODateTime; checkOutAt: ISODateTime | null; method: "app" | "commander"; methodNote: string; recordedBy: ID;
  minutes: AttendanceMinutes; lateMinutes: number; earlyLeaveMinutes: number; status: AttendanceStatus;
  timeApprovedBy: ID | null; timeApprovedAt: ISODateTime | null; payApprovedBy: ID | null; payApprovedAt: ISODateTime | null;
  rejectReason: string; returnNote: string;
}

// ===== Đợt 3: lương =====
export interface PayRate { id: ID; employeeId: ID | null; jobTitle: string | null; hourlyRateVnd: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }
export interface PayRateRecord extends PayRate { createdBy: ID; createdAt: ISODateTime }
export type FormulaStatus = "draft" | "active" | "retired";
export interface PayFormula { id: ID; code: string; name: string; version: number; expression: string; status: FormulaStatus; effectiveFrom: ISODate | null; createdBy: ID; createdAt: ISODateTime }
export type ComponentKind = "earning" | "allowance" | "deduction";
export interface PayComponent { id: ID; code: string; name: string; kind: ComponentKind; active: boolean }
export type PayrollStatus = "open" | "calculated" | "locked";
export interface PayrollPeriod {
  id: ID; code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate; status: PayrollStatus;
  calculatedAt: ISODateTime | null; calculatedBy: ID | null; inputHash: string | null; lockedAt: ISODateTime | null; lockedBy: ID | null;
}
export interface PayrollAdjustment { id: ID; periodId: ID; employeeId: ID; componentId: ID; amountVnd: number; note: string; sourcePeriodCode: string | null; createdBy: ID; createdAt: ISODateTime }
export interface PayslipLine { componentCode: string; kind: ComponentKind; description: string; quantity: number | null; unitAmountVnd: number | null; amountVnd: number }
export interface Payslip {
  id: ID; periodId: ID; employeeId: ID; totalMinutes: AttendanceMinutes; lines: PayslipLine[];
  grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: { rateId: ID; hourlyRateVnd: number; effectiveFrom: ISODate; source: "employee" | "job_title" }[]; formulaSnapshot: { code: string; version: number; expression: string }; calculatedAt: ISODateTime;
}

// ===== Đợt 3: hợp đồng =====
export type ContractStatus = "draft" | "active" | "terminated";
export interface ServiceContract {
  id: ID; contractNo: string; title: string; customerId: ID; projectIds: ID[]; signedDate: ISODate | null; effectiveFrom: ISODate; effectiveTo: ISODate | null;
  valueVnd: number | null; autoRenew: boolean; noticeDays: number; status: ContractStatus;
}
export interface ContractFileMeta { name: string; sizeBytes: number; sha256: string }
export type ContractDocKind = "main" | "annex";
export type ContractDocSource = "upload_word" | "upload_scan" | "generated";
export type ContractDocStatus = "draft" | "approved";
export interface ContractDocument {
  id: ID; contractType: "service" | "labor"; contractId: ID; kind: ContractDocKind; source: ContractDocSource; version: number; title: string;
  file: ContractFileMeta | null; contentMarkdown: string | null; warnings: string[]; templateId: ID | null; filledValues: Record<string, string>;
  status: ContractDocStatus; createdBy: ID; createdAt: ISODateTime; approvedBy: ID | null; approvedAt: ISODateTime | null;
}
export type TemplateStatus = "draft" | "legal_approved" | "retired";
export interface ContractTemplate {
  id: ID; code: string; contractType: "service" | "labor"; name: string; version: number; body: string; placeholders: string[];
  status: TemplateStatus; createdBy: ID; createdAt: ISODateTime; approvedBy: ID | null; approvedAt: ISODateTime | null;
}
export interface ContractReminder { id: ID; contractType: "service" | "labor"; contractId: ID; remindOn: ISODate; recipientUserId: ID; outboxId: ID; acknowledgedAt: ISODateTime | null }

// ===== Đợt 3: hệ thống =====
export interface CompanySettings { name: string; hotline: string; defaultGraceMinutes: number }
