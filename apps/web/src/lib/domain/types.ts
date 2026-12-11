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
export interface LaborContract { id: ID; employeeId: ID; contractNo: string; laborType: "indefinite" | "definite" | "probation"; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; status: "active" | "expired" | "terminated" }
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
export interface Incident { id: ID; siteId: ID; projectId: ID; submissionId: ID | null; reportedBy: ID; occurredAt: ISODateTime; severity: "low" | "medium" | "high"; incidentType: string; description: string; status: "open" | "in_progress" | "resolved" }
export interface DailyReport { id: ID; siteId: ID; projectId: ID; reportDate: ISODate; status: "draft" | "approved" | "sent"; approvedBy: ID | null; approvedAt: ISODateTime | null; commanderNote: string | null }
export interface AccessLink { id: ID; tokenHash: string; purpose: "daily_report"; customerContactId: ID; projectId: ID; siteId: ID; reportDate: ISODate; expiresAt: ISODateTime; revokedAt: ISODateTime | null }
export interface AppUser { id: ID; username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null }
export interface AuditEntry { id: ID; occurredAt: ISODateTime; userId: ID | null; action: string; entityType: string; entityId: ID; summary: string; before: unknown; after: unknown }
export interface ProfileExport { id: ID; exportedBy: ID; customerId: ID; projectId: ID | null; employeeIds: ID[]; hiddenGroups: string[]; exportedAt: ISODateTime }
