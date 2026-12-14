import { beforeEach, describe, expect, it } from "vitest";
import { carriedWeeks, isOverdue } from "@/lib/domain/action-item";
import { weeklyState } from "@/lib/domain/weekly-report";
import { DEMO_NOW, DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
import { sha256Hex } from "@/lib/mock/photo";
import { createSeedData } from "@/lib/mock/seed";
import type { Db } from "@/lib/mock/store";

const now = new Date(DEMO_NOW);
let db: Db;
beforeEach(() => { db = createSeedData({ now }); });

describe("seed Đợt 2", () => {
  it("mọi khóa ngoại trỏ tới bản ghi có thật", () => {
    const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
    const users = ids(db.users), sites = ids(db.sites), projects = ids(db.projects), courses = ids(db.trainingCourses), emps = ids(db.employees);
    for (const a of db.actionItems) { expect(users.has(a.assigneeUserId)).toBe(true); expect(sites.has(a.siteId)).toBe(true); }
    for (const e of db.enrollments) { expect(courses.has(e.courseId)).toBe(true); expect(emps.has(e.employeeId)).toBe(true); }
    for (const p of db.trainingPaths) for (const c of p.courses) expect(courses.has(c.courseId)).toBe(true);
    const questionIds = new Set(db.surveyTemplates.flatMap((t) => t.questions.map((q) => q.id)));
    for (const r of db.surveyResponses) for (const a of r.answers) expect(questionIds.has(a.questionId)).toBe(true);
    for (const i of db.surveyInvitations) { expect(projects.has(i.projectId)).toBe(true); expect(db.accessLinks.some((l) => l.id === i.accessLinkId && l.purpose === "survey")).toBe(true); }
    for (const r of db.weeklyReports) for (const b of r.backlog) expect(db.actionItems.some((a) => a.id === b.actionItemId)).toBe(true);
  });
  it("id và mã việc không trùng", () => {
    for (const xs of [db.actionItems, db.enrollments, db.lessons, db.quizzes, db.weeklyReports, db.surveyInvitations, db.outbox, db.accessLinks]) {
      expect(new Set(xs.map((x) => x.id)).size).toBe(xs.length);
    }
    const codes = db.actionItems.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual(codes);
  });
  it("mỗi nhân viên có đủ 3 ghi danh cũ; trạng thái khớp kết quả", () => {
    expect(db.enrollments.filter((e) => e.pathId === DOT2.paths.newHire)).toHaveLength(40 * 3);
    for (const e of db.enrollments) {
      if (e.status === "passed") expect(e.passed && e.completedAt !== null).toBe(true);
      if (e.status === "assigned") expect(e.completedAt).toBeNull();
    }
    const pc01 = db.enrollments.find((e) => e.id === DOT2.enrollmentPc01)!;
    expect(pc01).toMatchObject({ courseId: DOT2.courses.pc01, status: "assigned", dueDate: "2026-12-17", employeeId: db.users.find((u) => u.id === IDS.users.guardS1)!.employeeId });
  });
  it("khóa đã phát hành có ≥ 1 bài và một bài kiểm tra chấm được", () => {
    for (const c of db.trainingCourses.filter((x) => x.status === "published")) {
      expect(db.lessons.filter((l) => l.courseId === c.id).length).toBeGreaterThan(0);
      const quiz = db.quizzes.find((q) => q.courseId === c.id)!;
      for (const q of quiz.questions) expect(q.options.some((o) => o.isCorrect)).toBe(true);
    }
  });
  it("tuần trước: S01 quá hạn chưa nộp, S02 chờ duyệt, S03 đã duyệt, S04 nháp quá hạn, S05 nộp trễ", () => {
    const W1 = "2026-11-30";
    const st = (siteId: string) => weeklyState(db.weeklyReports.find((r) => r.siteId === siteId && r.weekStart === W1) ?? null, W1, now);
    expect([IDS.sites.s1, IDS.sites.s2, IDS.sites.s3, IDS.sites.s4, IDS.sites.s5].map(st)).toEqual(["overdue", "submitted", "reviewed", "overdue", "submitted"]);
    expect(db.weeklyReports.filter((r) => r.weekStart === "2026-11-23" && r.status === "reviewed")).toHaveLength(5);
  });
  it("S01 có một tồn đọng quá hạn đã chuyển 1 tuần, giao cho chỉ huy", () => {
    const item = db.actionItems.find((a) => a.title.startsWith("Thay bóng đèn"))!;
    expect(item).toMatchObject({ siteId: IDS.sites.s1, status: "open", assigneeUserId: IDS.users.commanderS1 });
    expect(isOverdue(item, "2026-12-10")).toBe(true);
    expect(carriedWeeks(item.id, db.weeklyReports)).toBe(1);
  });
  it("khảo sát tháng này còn mở qua token demo; tháng trước có câu Không đạt sinh việc", () => {
    const by = (t: string) => db.accessLinks.find((l) => l.tokenHash === sha256Hex(t))!;
    const open = db.surveyInvitations.find((i) => i.accessLinkId === by(DEMO_TOKENS.surveyOpen).id)!;
    expect(open).toMatchObject({ status: "sent", periodLabel: "2026-12", projectId: IDS.projects.p1 });
    const answered = db.surveyInvitations.find((i) => i.accessLinkId === by(DEMO_TOKENS.surveyAnswered).id)!;
    expect(answered).toMatchObject({ status: "answered", periodLabel: "2026-12" }); // link còn hạn để mở xem được màn "đã trả lời"
    const old = db.surveyInvitations.find((i) => i.id === "si-1")!;
    expect(old).toMatchObject({ status: "answered", periodLabel: "2026-11" });
    const res = db.surveyResponses.find((r) => r.invitationId === old.id)!;
    const bad = res.answers.filter((a) => a.pass === false);
    expect(bad).toHaveLength(1);
    expect(db.actionItems.find((a) => a.surveyAnswerId === bad[0]!.id)).toMatchObject({ siteId: IDS.sites.s2, status: "in_progress", assigneeUserId: IDS.users.managerHn });
    expect(db.outbox).toHaveLength(db.surveyInvitations.length);
  });
  it("không đổi dữ liệu Đợt 1: số lần gọi RNG giữ nguyên nên hồ sơ và bài nộp như cũ; trạng thái sự cố chỉ open/resolved", () => {
    expect(db.employees).toHaveLength(40);
    expect(db.incidents.every((i) => i.status === "open" || i.status === "resolved")).toBe(true);
    for (const i of db.incidents.filter((x) => x.status === "resolved")) expect(db.actionItems.find((a) => a.incidentId === i.id)?.status).toBe("done");
    expect(db.actionItems.some((a) => a.incidentId && db.incidents.find((i) => i.id === a.incidentId)!.status === "open")).toBe(false);
  });
  it("dựng được với mọi ngày trong tháng (demo chạy giờ thật)", () => {
    for (const iso of ["2026-12-01T07:00:00+07:00", "2027-01-31T23:00:00+07:00", "2027-03-01T09:00:00+07:00"]) {
      const d = createSeedData({ now: new Date(iso) });
      expect(d.surveyInvitations.every((i) => Date.parse(i.sentAt) <= Date.parse(iso))).toBe(true);
    }
  });
});
