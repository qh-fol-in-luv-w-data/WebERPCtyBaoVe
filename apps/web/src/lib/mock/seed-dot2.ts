import { actionCode, pickDefaultAssignee } from "@/lib/domain/action-item";
import { INCIDENT_DUE_DAYS } from "@/lib/domain/incident";
import { formatDate } from "@/lib/domain/format";
import { addDays, monthKey, toIsoVn, toVnDate, vnDateTime, weekStartOf } from "@/lib/domain/time";
import type {
  ActionItem, ID, ISODate, Lesson, QuizQuestion, SurveyAnswer, SurveyQuestion, WeeklyAnswer, WeeklyReport,
} from "@/lib/domain/types";
import { DEMO_TOKENS, DOT2, IDS } from "./fixtures";
import { placeholderPhoto, sha256Hex } from "./photo";
import type { Db } from "./store";

export interface LegacyCourseResult { id: ID; employeeId: ID; courseCode: "VH01" | "KL01" | "NV01"; completedAt: ISODate | null; bestScore: number | null; passed: boolean }

const C = DOT2.courses;
const COURSE_BY_CODE = { VH01: C.vh01, KL01: C.kl01, NV01: C.nv01 } as const;
const at = (date: ISODate, hhmm: string) => toIsoVn(vnDateTime(date, hhmm));

/** Dữ liệu Đợt 2. Không dùng RNG và không đổi bản ghi nghiệp vụ của Đợt 1 (Q31). */
export function seedDot2(db: Db, opts: { now: Date; legacyResults: LegacyCourseResult[] }): void {
  const today = toVnDate(opts.now);
  seedTraining(db, today, opts.legacyResults);
  const items: Omit<ActionItem, "code">[] = [...incidentItems(db), ...seedWeekly(db, today), ...seedSurvey(db, opts.now, today)];
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  db.actionItems = items.map((it, i) => ({ ...it, code: actionCode(i + 1) }));
}

function assigneeOf(db: Db, siteId: ID): ID {
  const site = db.sites.find((s) => s.id === siteId)!;
  return pickDefaultAssignee({ users: db.users, siteId, siteBranchId: site.branchId });
}

function item(db: Db, over: Partial<ActionItem> & Pick<ActionItem, "id" | "siteId" | "title" | "createdAt" | "dueDate" | "sourceType">): Omit<ActionItem, "code"> {
  return {
    incidentId: null, weeklyReportId: null, surveyAnswerId: null, projectId: db.projectSites.find((p) => p.siteId === over.siteId && p.toDate === null)?.projectId ?? null,
    description: "", assigneeUserId: assigneeOf(db, over.siteId), createdBy: null, status: "open", startedAt: null, closedAt: null, closedBy: null, resolution: null, carriedFromId: null, reportedBy: null, reportedAt: null, returnNote: null,
    ...over,
  };
}

/** Mỗi sự cố của Đợt 1 có đúng một việc (Q5): sự cố đã xử lý kèm việc đã đóng, sự cố còn mở kèm việc chưa bắt đầu */
function incidentItems(db: Db): Omit<ActionItem, "code">[] {
  return db.incidents.map((i) => {
    const assignee = assigneeOf(db, i.siteId);
    const base = {
      id: `ai-${i.id}`, sourceType: "incident" as const, incidentId: i.id, siteId: i.siteId, projectId: i.projectId, title: `Khắc phục: ${i.incidentType}`,
      description: i.description, createdAt: i.occurredAt, dueDate: addDays(toVnDate(new Date(i.occurredAt)), INCIDENT_DUE_DAYS[i.severity]),
    };
    return item(db, i.status === "open" ? base : {
      ...base, status: "done", startedAt: i.occurredAt, closedAt: i.occurredAt, closedBy: assignee, resolution: "Đã khóa cửa, nhắc ca trực kiểm tra lại đầu ca.",
    });
  });
}

// ===== Đào tạo =====
type Q = [content: string, options: string[], correct: number[], type?: QuizQuestion["questionType"]];
const questions = (prefix: string, qs: Q[]): QuizQuestion[] => qs.map(([content, options, correct, type = "single"], i) => ({
  id: `${prefix}-q${i + 1}`, seq: i + 1, questionType: type, content, points: 1,
  options: options.map((o, k) => ({ id: `${prefix}-q${i + 1}-${"abcdefgh"[k]}`, seq: k + 1, content: o, isCorrect: correct.includes(k) })),
}));

function seedTraining(db: Db, today: ISODate, legacy: LegacyCourseResult[]): void {
  const course = (id: ID, code: string, name: string, category: "culture" | "discipline" | "professional", description: string, status: "published" | "draft" = "published") => ({ id, code, name, category, description, version: 1, status, familyId: id, supersededById: null });
  db.trainingCourses.push(
    course(C.vh01, "VH01", "Văn hóa công ty", "culture", "Giá trị cốt lõi và cách ứng xử với khách hàng."),
    course(C.kl01, "KL01", "Kỷ luật và nội quy", "discipline", "Nội quy ca trực, giờ giấc, đồng phục."),
    course(C.nv01, "NV01", "Nghiệp vụ tuần tra", "professional", "Cách đi tuần, chụp ảnh và báo tình huống."),
    course(C.pc01, "PC01", "Phòng cháy chữa cháy cơ bản", "professional", "Nhận biết nguy cơ cháy và dùng bình chữa cháy."),
    course(C.ch01, "CH01", "Kỹ năng chỉ huy mục tiêu", "professional", "Khóa đang soạn.", "draft"),
  );
  db.trainingPaths.push(
    { id: DOT2.paths.newHire, name: "Lộ trình nhân viên mới", description: "Bắt buộc trong 30 ngày đầu.", target: "new_hire", active: true, courses: [C.vh01, C.kl01, C.nv01].map((courseId, i) => ({ courseId, seq: i + 1, required: true })) },
    { id: DOT2.paths.periodic, name: "Huấn luyện định kỳ 2026", description: "Nhắc lại nghiệp vụ hằng năm.", target: "periodic", active: true, courses: [{ courseId: C.pc01, seq: 1, required: true }] },
  );
  const lesson = (id: ID, courseId: ID, seq: number, title: string, over: Partial<Lesson>): Lesson => ({ id, courseId, seq, title, contentType: "text", body: null, file: null, imageUrl: null, minReadSeconds: 5, ...over });
  db.lessons.push(
    lesson("ls-vh01-1", C.vh01, 1, "Giới thiệu công ty", { body: "Công ty cung cấp dịch vụ bảo vệ cho tòa nhà, siêu thị và trường học.\n\nMỗi nhân viên là hình ảnh của công ty trước khách hàng." }),
    lesson("ls-vh01-2", C.vh01, 2, "Chào hỏi và ứng xử", { contentType: "image", body: "Đứng thẳng, mỉm cười, chào trước khi hỏi.", imageUrl: placeholderPhoto("Tư thế chào khách", 200) }),
    lesson("ls-kl01-1", C.kl01, 1, "Nội quy ca trực", { contentType: "pdf", file: { name: "noi-quy-ca-truc.pdf", sizeKb: 840 } }),
    lesson("ls-nv01-1", C.nv01, 1, "Quy trình đi tuần", { body: "Đi đúng tuyến, đúng giờ. Tới điểm thì quan sát trước, chụp ảnh sau.\n\nThấy bất thường: chọn Không an toàn, ghi rõ tình huống và báo chỉ huy." }),
    lesson("ls-pc01-1", C.pc01, 1, "Nguyên nhân gây cháy thường gặp", { minReadSeconds: 10, body: "Phần lớn vụ cháy bắt đầu từ chập điện, quên tắt bếp, vứt tàn thuốc và để vật dễ cháy gần nguồn nhiệt.\n\nTrong ca trực, chú ý: ổ điện nóng, mùi khét, dây điện hở, thùng giấy để sát tủ điện." }),
    lesson("ls-pc01-2", C.pc01, 2, "Sử dụng bình chữa cháy", { contentType: "video", minReadSeconds: 10, body: "Rút chốt, hướng vòi vào gốc lửa, bóp cò, quét qua lại.", file: { name: "su-dung-binh-chua-chay.mp4", sizeKb: 18_400, durationSec: 95 } }),
  );
  const quiz = (id: ID, courseId: ID, title: string, passScore: number, timeLimitMin: number, shuffleQuestions: boolean, qs: Q[]) => ({ id, courseId, title, quizType: "test" as const, passScore, maxAttempts: 3, timeLimitMin, shuffleQuestions, questions: questions(id, qs) });
  db.quizzes.push(
    quiz("qz-vh01", C.vh01, "Kiểm tra: Văn hóa công ty", 70, 15, true, [
      ["Gặp khách lần đầu, việc làm trước tiên là gì?", ["Chào khách", "Hỏi giấy tờ", "Gọi điện cho quản lý"], [0]],
      ["Những hành vi nào không được làm trong ca?", ["Dùng điện thoại cá nhân", "Chỉ đường cho khách", "Ngủ gật"], [0, 2], "multi"],
      ["Nhân viên bảo vệ là hình ảnh của công ty trước khách hàng.", ["Đúng", "Sai"], [0], "true_false"],
    ]),
    quiz("qz-kl01", C.kl01, "Kiểm tra: Kỷ luật và nội quy", 70, 15, true, [
      ["Phải có mặt trước giờ giao ca bao lâu?", ["15 phút", "Đúng giờ", "Trễ 5 phút được"], [0]],
      ["Muốn đổi ca phải báo ai?", ["Chỉ huy mục tiêu", "Đồng nghiệp", "Khách hàng"], [0]],
      ["Được rời vị trí khi chưa có người thay.", ["Đúng", "Sai"], [1], "true_false"],
    ]),
    quiz("qz-nv01", C.nv01, "Kiểm tra: Nghiệp vụ tuần tra", 70, 15, true, [
      ["Tới điểm tuần tra, làm gì trước?", ["Quan sát", "Chụp ảnh ngay", "Đi tiếp"], [0]],
      ["Thấy cửa kho không khóa thì chọn gì trên app?", ["An toàn", "Không an toàn"], [1]],
      ["Tích các việc phải làm khi gặp tình huống không an toàn.", ["Ghi mô tả", "Báo chỉ huy"], [0, 1], "checklist"],
    ]),
    quiz("qz-pc01", C.pc01, "Kiểm tra: Phòng cháy chữa cháy cơ bản", 75, 10, false, [
      ["Phát hiện cháy, việc làm đầu tiên là gì?", ["Báo động cho mọi người", "Dọn tài sản", "Chụp ảnh đăng mạng"], [0]],
      ["Số điện thoại báo cháy là số nào?", ["113", "114", "115"], [1]],
      ["Bình bột dùng được cho đám cháy nào?", ["Chỉ chất rắn", "Chỉ chất lỏng", "Chất rắn, lỏng, khí và thiết bị điện"], [2]],
      ["Khi phun, hướng vòi vào đâu?", ["Ngọn lửa", "Gốc lửa", "Khói"], [1]],
    ]),
  );
  for (const r of legacy) {
    db.enrollments.push({
      id: r.id.replace(/^cr-/, "en-"), employeeId: r.employeeId, courseId: COURSE_BY_CODE[r.courseCode], pathId: DOT2.paths.newHire, source: r.completedAt ? "offline" : "app",
      assignedAt: at(addDays(r.completedAt ?? today, r.completedAt ? -14 : -5), "08:00"), assignedBy: IDS.users.hr, dueDate: r.completedAt ? null : addDays(today, 25),
      completedAt: r.completedAt, bestScore: r.bestScore, passed: r.passed, status: !r.completedAt ? "assigned" : r.passed ? "passed" : "failed",
    });
  }
  db.enrollments.push({
    id: DOT2.enrollmentPc01, employeeId: db.users.find((u) => u.id === IDS.users.guardS1)!.employeeId!, courseId: C.pc01, pathId: DOT2.paths.periodic, source: "app",
    assignedAt: at(addDays(today, -3), "09:00"), assignedBy: IDS.users.hr, dueDate: addDays(today, 7), completedAt: null, bestScore: null, passed: false, status: "assigned",
  });
}

// ===== Báo cáo tuần =====
function seedWeekly(db: Db, today: ISODate): Omit<ActionItem, "code">[] {
  const W1 = addDays(weekStartOf(today), -7);
  const W2 = addDays(W1, -7);
  const S = IDS.sites;
  db.weeklyTemplates.push({
    id: DOT2.weeklyTemplate, name: "Báo cáo tuần của chỉ huy", version: 1, active: true, createdAt: at(W2, "07:00"), // tuần đầu tiên dùng báo cáo tuần (Q1)
    items: ([
      ["checkbox", "Quân số đủ theo phương án bảo vệ", true], ["checkbox", "Đồng phục, tác phong đúng quy định", true],
      ["checkbox", "Sổ trực, sổ giao ca ghi đầy đủ", true], ["checkbox", "Bộ đàm, công cụ hỗ trợ, thiết bị PCCC dùng tốt", true],
      ["number", "Số lần kiểm tra đột xuất ca đêm", true], ["rating", "Tự đánh giá chất lượng bảo vệ trong tuần", true],
      ["text", "Tình hình nổi bật trong tuần", true], ["text", "Ý kiến của khách hàng trong tuần", false],
    ] as const).map(([itemType, content, required], i) => ({ id: `wi-${i + 1}`, seq: i + 1, itemType, content, required })),
  });
  const answers = (over: Record<string, Partial<WeeklyAnswer>> = {}): WeeklyAnswer[] => {
    const base = ["ok", "ok", "ok", "ok", "2", "4", "Ca trực ổn định, không có vụ việc lớn.", ""];
    return base.map((value, i) => ({ itemId: `wi-${i + 1}`, value, note: "", ...over[`wi-${i + 1}`] }));
  };
  const report = (siteId: ID, weekStart: ISODate, status: WeeklyReport["status"], submittedAt: string | null, over: Partial<WeeklyReport> = {}): WeeklyReport => {
    const commanderId = db.assignments.find((a) => a.siteId === siteId && a.assignmentRole === "commander" && a.endDate === null)!.employeeId;
    const reviewed = status === "reviewed";
    return {
      id: `wr-${siteId}-${weekStart}`, siteId, projectId: db.projectSites.find((p) => p.siteId === siteId)!.projectId, templateId: DOT2.weeklyTemplate, commanderId, weekStart, status,
      answers: answers(), backlog: [], newItems: [], recommendation: "", summary: status === "draft" ? null : { compliancePct: null, slotTotal: 0, missed: 0, unsafe: 0, incidents: 0, actionsOpened: 0, actionsClosed: 0 },
      firstSubmittedAt: submittedAt, submittedAt, submittedBy: submittedAt ? db.users.find((u) => u.employeeId === commanderId)?.id ?? null : null,
      reviewedAt: reviewed ? at(addDays(weekStart, 7), "15:00") : null, reviewedBy: reviewed ? IDS.users.managerHn : null, reviewNote: reviewed ? "Đã xem. Tiếp tục duy trì." : null, returnedAt: null,
      ...over,
    };
  };
  const items = [
    item(db, { id: "ai-s1-den", siteId: S.s1, sourceType: "manual", title: "Thay bóng đèn hỏng khu bãi xe B2", description: "3 bóng hỏng, camera nhìn không rõ ban đêm.", createdAt: at(addDays(W2, 2), "09:00"), dueDate: addDays(W1, 2), createdBy: IDS.users.managerHn }),
    item(db, { id: "ai-s1-binh", siteId: S.s1, sourceType: "manual", title: "Bổ sung 2 bình chữa cháy tầng hầm", createdAt: at(addDays(W2, 1), "10:00"), dueDate: addDays(W1, 4), createdBy: IDS.users.managerHn, status: "done", startedAt: at(W1, "08:00"), closedAt: at(addDays(W1, 3), "16:00"), closedBy: IDS.users.commanderS1, resolution: "Đã nhận 2 bình MFZ4 và đặt đúng vị trí." }),
    item(db, { id: "ai-s3-khoa", siteId: S.s3, sourceType: "weekly_report", weeklyReportId: `wr-${S.s3}-${W2}`, title: "Sửa khóa cửa kho hàng sau", description: "Ổ khóa kẹt, phải gài tạm.", createdAt: at(addDays(W2, 6), "19:00"), dueDate: addDays(W1, 11), createdBy: null }),
    item(db, { id: "ai-s5-so-do", siteId: S.s5, sourceType: "manual", title: "Rà soát sơ đồ thoát hiểm khu nhà ăn", createdAt: at(addDays(W1, 1), "09:00"), dueDate: addDays(today, 5), createdBy: IDS.users.admin }),
  ];
  const sun = (w: ISODate) => at(addDays(w, 6), "19:00");
  db.weeklyReports.push(
    report(S.s1, W2, "reviewed", sun(W2), { backlog: [{ actionItemId: "ai-s1-den", decision: "carry", note: "Chờ ban quản lý cấp bóng." }, { actionItemId: "ai-s1-binh", decision: "carry", note: "Đã đặt mua, chờ giao." }] }),
    report(S.s2, W2, "reviewed", sun(W2)), report(S.s3, W2, "reviewed", sun(W2)), report(S.s4, W2, "reviewed", sun(W2)), report(S.s5, W2, "reviewed", sun(W2)),
    report(S.s2, W1, "submitted", sun(W1), { answers: answers({ "wi-1": { value: "not_ok", note: "Thiếu 1 người ca đêm thứ Năm." } }), recommendation: "Đề nghị bổ sung 1 người dự phòng ca đêm." }),
    report(S.s3, W1, "reviewed", sun(W1), { backlog: [{ actionItemId: "ai-s3-khoa", decision: "carry", note: "Thợ hẹn tuần sau." }] }),
    report(S.s4, W1, "draft", null, { answers: answers({ "wi-7": { value: "" } }) }),
    report(S.s5, W1, "submitted", at(addDays(W1, 8), "10:00")),
  );
  return items;
}

// ===== Khảo sát =====
function seedSurvey(db: Db, now: Date, today: ISODate): Omit<ActionItem, "code">[] {
  const thisFirst = `${monthKey(today)}-01`;
  const prevFirst = `${monthKey(addDays(thisFirst, -1))}-01`;
  const qs: SurveyQuestion[] = ([
    ["pass_fail", "Dịch vụ bảo vệ trong kỳ đạt yêu cầu", false, true], ["pass_fail", "Quân số và giờ trực đúng thỏa thuận", true, true],
    ["pass_fail", "Thái độ, tác phong của nhân viên bảo vệ", true, true], ["rating", "Mức hài lòng chung", false, true], ["text", "Đề nghị của Quý khách", false, false],
  ] as const).map(([questionType, content, perSite, required], i) => ({ id: `sq-${i + 1}`, seq: i + 1, questionType, content, perSite, required }));
  db.surveyTemplates.push({ id: DOT2.surveyTemplate, name: "Khảo sát chất lượng dịch vụ", version: 1, active: true, questions: qs, createdAt: at("2026-01-01", "08:00") });
  const createdAt = at(addDays(prevFirst, -17), "09:00");
  db.surveySchedules.push(
    { id: DOT2.schedules.monthly, name: "Khảo sát hằng tháng", templateId: DOT2.surveyTemplate, triggerType: "periodic", dayOfMonth: 1, scope: "all", customerId: null, projectId: null, responseDays: 30, active: true, createdAt, createdBy: IDS.users.admin },
    { id: DOT2.schedules.projectEnd, name: "Khảo sát khi kết thúc dự án", templateId: DOT2.surveyTemplate, triggerType: "project_end", dayOfMonth: null, scope: "all", customerId: null, projectId: null, responseDays: 14, active: true, createdAt, createdBy: IDS.users.admin },
  );
  const out: Omit<ActionItem, "code">[] = [];
  const invite = (n: number, first: ISODate, contactId: ID, projectId: ID, token: string, answer: { bad?: { siteId: ID; questionId: ID; comment: string }; general: string } | null) => {
    const sentAt = at(first, "08:00");
    if (Date.parse(sentAt) > now.getTime()) return; // demo chạy giờ thật, sáng mùng 1 trước 08:00
    const contact = db.contacts.find((c) => c.id === contactId)!;
    const project = db.projects.find((p) => p.id === projectId)!;
    const expiresAt = at(addDays(first, 30), "08:00");
    const id = `si-${n}`;
    db.accessLinks.push({ id: `al-ks-${n}`, tokenHash: sha256Hex(token), purpose: "survey", customerContactId: contactId, projectId, siteId: null, reportDate: null, expiresAt, revokedAt: null });
    db.surveyInvitations.push({ id, scheduleId: DOT2.schedules.monthly, templateId: DOT2.surveyTemplate, projectId, customerContactId: contactId, accessLinkId: `al-ks-${n}`, periodLabel: monthKey(first), sentAt, expiresAt, status: answer ? "answered" : "sent" });
    db.outbox.push({
      id: `ob-ks-${n}`, kind: "survey_invitation", toName: contact.fullName, toAddress: contact.email, subject: `Mời đánh giá dịch vụ bảo vệ – ${project.name}`,
      body: `Kính gửi ${contact.fullName},\n\nMời Quý khách dành 2 phút đánh giá dịch vụ bảo vệ. Link có hiệu lực đến ${formatDate(expiresAt)}.`, linkPath: `/s/${token}`, createdAt: sentAt, relatedType: "survey_invitation", relatedId: id,
    });
    if (!answer) return;
    const submittedAt = [at(addDays(first, 2), "10:00"), toIsoVn(now)].sort((a, b) => Date.parse(a) - Date.parse(b))[0]!;
    const siteIds = db.projectSites.filter((p) => p.projectId === projectId).map((p) => p.siteId);
    const answers: SurveyAnswer[] = qs.flatMap((q) => (q.perSite ? siteIds : [null]).map((siteId) => {
      const bad = answer.bad && answer.bad.questionId === q.id && answer.bad.siteId === siteId ? answer.bad : null;
      return { id: `sa-${n}-${q.id}-${siteId ?? "da"}`, responseId: `sr-${n}`, questionId: q.id, siteId, pass: q.questionType === "pass_fail" ? !bad : null, rating: q.questionType === "rating" ? (answer.bad ? 3 : 5) : null, comment: bad?.comment ?? "" };
    }));
    db.surveyResponses.push({ id: `sr-${n}`, invitationId: id, submittedAt, overallPass: !answer.bad, generalComment: answer.general, answers });
    if (answer.bad) {
      const { siteId, questionId, comment } = answer.bad;
      out.push(item(db, { id: `ai-ks-${n}`, siteId, projectId, sourceType: "survey", surveyAnswerId: `sa-${n}-${questionId}-${siteId}`, title: "Khắc phục: Quân số và giờ trực đúng thỏa thuận", description: comment, createdAt: submittedAt, dueDate: addDays(toVnDate(new Date(submittedAt)), 45), status: "in_progress", startedAt: submittedAt }));
    }
  };
  invite(1, prevFirst, "cc-01", IDS.projects.p1, "demo-ks-an-phu-thang-truoc-9b8a7c6d", { bad: { siteId: IDS.sites.s2, questionId: "sq-2", comment: "Ca đêm một số ngày thiếu 1 bảo vệ tại cổng phụ." }, general: "Nhân viên lịch sự." });
  invite(2, prevFirst, "cc-02", IDS.projects.p2, "demo-ks-hoa-binh-thang-truoc-1a2b3c4d", { general: "Hài lòng." });
  invite(3, thisFirst, "cc-01", IDS.projects.p1, DEMO_TOKENS.surveyOpen, null);
  invite(4, thisFirst, "cc-02", IDS.projects.p2, DEMO_TOKENS.surveyAnswered, { general: "Duy trì như hiện tại." });
  return out;
}
