import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  addLesson, addPathCourse, addQuestion, assignCourse, assignPath, createCourse, createPath, getCourse, getPath, learnerOptions, listCourses, listLearners, listPaths, publishCourse, removeLesson, removeQuestion, updateCourse, updateLesson, updateQuestion, updateQuizSettings,
} from "@/lib/data/training-admin";
import { completeLesson, myCourse, openLesson, startAttempt, submitAttempt } from "@/lib/data/training-learn";
import { courseResultsOf } from "@/lib/data/training-results";
import { guardTodos } from "@/lib/data/todos";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const C = DOT2.courses;
const hr = () => ctxFor(IDS.users.hr);
const mgr = () => ctxFor(IDS.users.managerHn);
const empOf = (uid: string) => getDb().users.find((u) => u.id === uid)!.employeeId!;
const draftLesson = { title: "Bài mở đầu", contentType: "text", body: "Nội dung đủ dài cho một bài học.", fileName: "", minReadSeconds: "5" };
const question = { questionType: "single", content: "Câu hỏi mẫu?", points: "1", options: [{ content: "Đúng", isCorrect: true }, { content: "Sai", isCorrect: false }] };

const settings = { quizType: "test", title: "Kiểm tra PCCC", passScore: "75", maxAttempts: "3", timeLimitMin: "", shuffleQuestions: "khong" };

describe("data/training-admin", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("xem được thì không mặc nhiên sửa được", () => {
    expect(listPaths(mgr()).map((p) => p.courses)).toEqual([3, 1]);
    expect(listCourses(mgr()).find((c) => c.id === C.pc01)).toMatchObject({ lessons: 2, questions: 4, status: "published" });
    expect(() => createCourse(mgr(), {})).toThrow(ForbiddenError);
    expect(() => assignCourse(mgr(), C.pc01, {})).toThrow(ForbiddenError);
    expect(() => listPaths(ctxFor(IDS.users.guardS1))).toThrow(ForbiddenError);
    expect(() => getCourse(mgr(), "khong-co")).toThrow(NotFoundError);
  });
  it("soạn khóa: mã không trùng, chưa có bài thì chưa phát hành được, phát hành rồi mới giao được", () => {
    expect(createCourse(hr(), { code: "PC01", name: "Khóa trùng mã", category: "professional", description: "" })).toMatchObject({ ok: false, fieldErrors: { code: "Mã khóa đã có" } });
    const r = createCourse(hr(), { code: "gt01", name: "Giao tiếp với khách", category: "culture", description: "" });
    if (!r.ok) throw new Error(r.error);
    const id = r.data.id;
    expect(publishCourse(hr(), id)).toEqual({ ok: false, error: "Thêm ít nhất 1 bài học trước khi phát hành." });
    expect(addLesson(hr(), id, draftLesson).ok).toBe(true);
    expect(addLesson(hr(), id, { ...draftLesson, title: "Phim mẫu", contentType: "video", body: "", fileName: "phim.mp4" }).ok).toBe(true);
    expect(getCourse(hr(), id).lessons.map((l) => [l.seq, l.title, l.file?.name ?? null])).toEqual([[1, "Bài mở đầu", null], [2, "Phim mẫu", "phim.mp4"]]);
    expect(updateQuizSettings(hr(), id, { ...settings, title: "Kiểm tra giao tiếp" }).ok).toBe(true);
    expect(publishCourse(hr(), id)).toEqual({ ok: false, error: "Bài kiểm tra chưa có câu hỏi nào." });
    expect(addQuestion(hr(), id, question).ok).toBe(true);
    const due = { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" };
    expect(assignCourse(hr(), id, due)).toEqual({ ok: false, error: "Chỉ giao được khóa đã phát hành." });
    expect(publishCourse(hr(), id).ok).toBe(true);
    expect(assignCourse(hr(), id, due)).toEqual({ ok: true, data: { assigned: 1, skipped: 0 } });
    expect(getCourse(hr(), id)).toMatchObject({ status: "published", course: { version: 1 }, quiz: { timeLimitMin: null, questions: [{ content: "Câu hỏi mẫu?" }] } });
  });
  it("giao khóa: bỏ qua người đang học, chặn hạn quá khứ và nhân viên lạ", () => {
    const ids = [empOf(IDS.users.guardS1), empOf(IDS.users.guardS4)];
    expect(assignCourse(hr(), C.pc01, { employeeIds: ids, dueDate: "2026-12-09" })).toMatchObject({ ok: false, fieldErrors: { dueDate: expect.stringContaining("trước hôm nay") } });
    expect(assignCourse(hr(), C.pc01, { employeeIds: ["nv-la"], dueDate: "2026-12-31" })).toMatchObject({ ok: false });
    expect(assignCourse(hr(), C.pc01, { employeeIds: ids, dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 1, skipped: 1 } });
    expect(getDb().enrollments.at(-1)).toMatchObject({ employeeId: ids[1], courseId: C.pc01, source: "app", status: "assigned", dueDate: "2026-12-31", assignedBy: IDS.users.hr });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "course.assign", entityType: "training_course", entityId: C.pc01 });
  });
  it("lộ trình: thêm khóa một lần, giao cả lộ trình bỏ qua khóa đã đạt", () => {
    const r = createPath(hr(), { name: "Lộ trình chỉ huy", description: "", target: "commander" });
    if (!r.ok) throw new Error(r.error);
    expect(assignPath(hr(), r.data.id, { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" })).toEqual({ ok: false, error: "Lộ trình chưa có khóa nào đã phát hành." });
    expect(addPathCourse(hr(), r.data.id, { courseId: C.pc01, required: "co" }).ok).toBe(true);
    expect(addPathCourse(hr(), r.data.id, { courseId: C.pc01, required: "co" })).toMatchObject({ ok: false, fieldErrors: { courseId: "Khóa này đã có trong lộ trình" } });
    expect(addPathCourse(hr(), r.data.id, { courseId: C.ch01, required: "co" })).toMatchObject({ ok: false, fieldErrors: { courseId: "Khóa này chưa phát hành" } });
    expect(getPath(hr(), r.data.id).courses.map((c) => c.code)).toEqual(["PC01"]);
    const employeeId = getDb().employees.find((e) => ["VH01", "KL01", "NV01"].every((code) => getDb().enrollments.some((x) => x.employeeId === e.id && x.passed && x.courseId === getDb().trainingCourses.find((c) => c.code === code)!.id)))!.id;
    expect(assignPath(hr(), DOT2.paths.newHire, { employeeIds: [employeeId], dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 0, skipped: 3 } });
  });
  it("khóa chưa ai được giao: sửa tại chỗ; khóa đã phát hành phải còn ít nhất 1 bài và 1 câu (Q15)", () => {
    getDb().enrollments = getDb().enrollments.filter((e) => e.courseId !== C.pc01);
    const same = { ok: true, data: { courseId: C.pc01, version: 1 } };
    for (const n of [1, 2, 3]) expect(removeQuestion(hr(), C.pc01, `qz-pc01-q${n}`)).toEqual(same);
    expect(removeQuestion(hr(), C.pc01, "qz-pc01-q4")).toEqual({ ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 câu hỏi." });
    expect(removeLesson(hr(), C.pc01, "ls-pc01-1")).toEqual(same);
    expect(removeLesson(hr(), C.pc01, "ls-pc01-2")).toEqual({ ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 bài học." });
    expect(getCourse(hr(), C.pc01)).toMatchObject({ course: { version: 1 }, lessons: [{ seq: 1 }], versions: [{ version: 1 }] });
  });
  it("khóa đã có người học: sửa tạo phiên bản mới, ghi danh cũ giữ nội dung cũ, giao mới và lộ trình dùng bản mới (Q15)", () => {
    expect(addPathCourse(hr(), DOT2.paths.newHire, { courseId: C.pc01, required: "co" }).ok).toBe(true);
    const res = updateQuestion(hr(), C.pc01, "qz-pc01-q2", { questionType: "single", content: "Gọi số nào để báo cháy?", points: "2", options: [{ content: "114", isCorrect: true }, { content: "113", isCorrect: false }] });
    if (!res.ok) throw new Error(res.error);
    const v2 = res.data.courseId;
    expect(res.data.version).toBe(2);
    expect(v2).not.toBe(C.pc01);
    // Bản cũ không đổi, không sửa và không giao tiếp được; học viên cũ vẫn ở bản cũ
    const old = getCourse(hr(), C.pc01);
    expect(old).toMatchObject({ canManage: false, latestId: v2, course: { version: 1 }, quiz: { questions: [{}, { content: "Số điện thoại báo cháy là số nào?" }, {}, {}] } });
    expect(old.versions.map((v) => [v.version, v.learners])).toEqual([[2, 0], [1, 1]]);
    expect(getDb().enrollments.find((e) => e.id === DOT2.enrollmentPc01)!.courseId).toBe(C.pc01);
    const refused = { ok: false, error: "Khóa này đã có phiên bản 2. Mở phiên bản mới nhất để làm tiếp." };
    expect(addLesson(hr(), C.pc01, draftLesson)).toEqual(refused);
    expect(updateQuizSettings(hr(), C.pc01, settings)).toEqual(refused);
    expect(assignCourse(hr(), C.pc01, { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" })).toEqual(refused);
    // Bản mới đủ bài học và câu hỏi; sửa tiếp khi chưa giao ai thì không tăng phiên bản nữa
    expect(getCourse(hr(), v2)).toMatchObject({ canManage: true, status: "published", lessons: [{ seq: 1 }, { seq: 2 }], quiz: { questions: [{}, { content: "Gọi số nào để báo cháy?", points: 2 }, {}, {}] } });
    expect(updateCourse(hr(), v2, { code: "PC01", name: "PCCC cơ bản 2027", category: "professional", description: "" })).toEqual({ ok: true, data: { courseId: v2, version: 2 } });
    // Danh sách một dòng mỗi khóa, lộ trình và giao mới dùng bản mới; người đang học bản cũ được bỏ qua
    expect(listCourses(hr()).filter((c) => c.code === "PC01")).toMatchObject([{ id: v2, version: 2, name: "PCCC cơ bản 2027", learners: 1 }]);
    expect(getPath(hr(), DOT2.paths.newHire).courses.map((c) => c.courseId)).toContain(v2);
    expect(getPath(hr(), DOT2.paths.newHire).courseOptions.map((o) => o.value)).not.toContain(C.pc01);
    expect(assignCourse(hr(), v2, { employeeIds: [empOf(IDS.users.guardS1), empOf(IDS.users.guardS4)], dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 1, skipped: 1 } });
    expect(getDb().enrollments.at(-1)).toMatchObject({ employeeId: empOf(IDS.users.guardS4), courseId: v2 });
    expect(listLearners(hr(), { courseId: v2 }).map((l) => l.courseVersion).sort()).toEqual([1, 2]);
    expect(getDb().audit.find((a) => a.action === "course.new_version")).toMatchObject({ entityId: v2, before: { courseId: C.pc01, version: 1 } });
    expect(guardTodos(ctxFor(IDS.users.guardS1)).find((t) => t.id === DOT2.enrollmentPc01)).toBeDefined();
  });
  it("giảm số lượt làm khi có người đã dùng lượt: người đó giữ số lượt cũ và làm nốt được, không bị kẹt; trượt hết lượt thì giao lại được", () => {
    const guard = () => ctxFor(IDS.users.guardS1);
    const en = DOT2.enrollmentPc01;
    for (const l of ["ls-pc01-1", "ls-pc01-2"]) { openLesson(guard(), en, l); setNow(new Date(guard().now.getTime() + 60_000).toISOString()); expect(completeLesson(guard(), en, l).ok).toBe(true); }
    const fail = () => {
      const a = startAttempt(guard(), en);
      if (!a.ok) throw new Error(a.error);
      expect(submitAttempt(guard(), a.data.id, { answers: {} }).ok).toBe(true);
    };
    fail(); fail();
    const res = updateQuizSettings(hr(), C.pc01, { ...settings, maxAttempts: "1" });
    if (!res.ok) throw new Error(res.error);
    expect(getCourse(hr(), res.data.courseId).quiz!.maxAttempts).toBe(1);
    expect(myCourse(guard(), en).quiz).toMatchObject({ maxAttempts: 3, used: 2, state: "ready" });
    fail();
    expect(myCourse(guard(), en)).toMatchObject({ status: "failed", quiz: { state: "exhausted" } });
    expect(assignCourse(hr(), res.data.courseId, { employeeIds: [empOf(IDS.users.guardS1)], dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 1, skipped: 0 } });
    // Hồ sơ: một dòng cho khóa, là kết quả của phiên bản đã học
    const mine = () => courseResultsOf(getDb(), empOf(IDS.users.guardS1)).filter((r) => r.courseCode === "PC01");
    expect(mine()).toHaveLength(1);
    Object.assign(getDb().enrollments.at(-1)!, { status: "passed", passed: true, bestScore: 90, completedAt: "2026-12-12" });
    expect(mine()).toMatchObject([{ courseName: "Phòng cháy chữa cháy cơ bản (phiên bản 2)", bestScore: 90, passed: true }]);
  });
  it("bài hình ảnh có ảnh mẫu; sửa bài đổi loại thì bỏ tệp cũ; bài Checklist chỉ nhận câu Checklist", () => {
    const r = createCourse(hr(), { code: "AN01", name: "Nhận diện biển báo", category: "professional", description: "" });
    if (!r.ok) throw new Error(r.error);
    const id = r.data.id;
    expect(addLesson(hr(), id, { title: "Biển thoát hiểm", contentType: "image", body: "", fileName: "", minReadSeconds: "5" }).ok).toBe(true);
    const lesson = () => getCourse(hr(), id).lessons[0]!;
    expect(lesson()).toMatchObject({ contentType: "image", file: null, imageUrl: expect.stringMatching(/^data:image/) });
    expect(updateLesson(hr(), id, lesson().id, { title: "Biển báo", contentType: "pdf", body: "", fileName: "", minReadSeconds: "5" })).toMatchObject({ ok: false, fieldErrors: { fileName: "Nhập tên tệp" } });
    expect(updateLesson(hr(), id, lesson().id, { title: "Biển báo", contentType: "pdf", body: "", fileName: "bien-bao.pdf", minReadSeconds: "5" }).ok).toBe(true);
    expect(lesson()).toMatchObject({ seq: 1, title: "Biển báo", file: { name: "bien-bao.pdf" }, imageUrl: null });
    expect(updateQuizSettings(hr(), id, { ...settings, quizType: "checklist" }).ok).toBe(true);
    expect(addQuestion(hr(), id, question)).toMatchObject({ ok: false, fieldErrors: { questionType: "Bài Checklist chỉ nhận câu dạng Checklist" } });
    expect(addQuestion(hr(), id, { questionType: "checklist", content: "Kiểm tra biển báo", points: "1", options: [{ content: "Đèn sáng", isCorrect: true }] }).ok).toBe(true);
    expect(getCourse(hr(), id).quiz).toMatchObject({ quizType: "checklist", questions: [{ questionType: "checklist" }] });
    expect(updateQuizSettings(hr(), C.kl01, { ...settings, quizType: "checklist" })).toMatchObject({ ok: false, fieldErrors: { quizType: expect.stringContaining("câu trắc nghiệm") } });
    expect(getCourse(hr(), C.kl01).versions).toHaveLength(1); // nhập sai thì không tạo phiên bản
  });
  it("tiến độ học viên của lộ trình: theo phạm vi, số khóa đã đạt, nhận cả kết quả của phiên bản khác", () => {
    const rows = getPath(hr(), DOT2.paths.newHire).progress;
    expect(rows.length).toBeGreaterThan(getPath(mgr(), DOT2.paths.newHire).progress.length);
    expect(rows.every((r) => r.total === 3 && r.passed <= 3)).toBe(true);
    const done = rows.find((r) => r.status === "passed")!;
    expect(done.passed).toBe(3);
    expect(addLesson(hr(), C.vh01, draftLesson)).toMatchObject({ ok: true, data: { version: 2 } });
    expect(getPath(hr(), DOT2.paths.newHire).progress.find((r) => r.employeeId === done.employeeId)).toMatchObject({ passed: 3, status: "passed" });
  });
  it("tiến độ lộ trình định kỳ: đã đạt năm trước, giao lại thì tính lượt mới nhất; lộ trình nhân viên mới vẫn giữ kết quả đạt", () => {
    const employeeId = empOf(IDS.users.guardS1);
    const row = (path: string) => getPath(hr(), path).progress.find((r) => r.employeeId === employeeId);
    const pass = (at: string) => Object.assign(getDb().enrollments.filter((e) => e.employeeId === employeeId && e.courseId === C.pc01).at(-1)!, { status: "passed", passed: true, bestScore: 90, completedAt: at });
    pass("2026-12-08");
    expect(row(DOT2.paths.periodic)).toMatchObject({ passed: 1, total: 1, status: "passed" });
    expect(assignPath(hr(), DOT2.paths.periodic, { employeeIds: [employeeId], dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 1, skipped: 0 } });
    expect(row(DOT2.paths.periodic)).toMatchObject({ passed: 0, total: 1, status: "assigned", dueDate: "2026-12-31" });
    // Hồ sơ vẫn ghi kết quả đã đạt
    expect(courseResultsOf(getDb(), employeeId).find((r) => r.courseCode === "PC01")).toMatchObject({ passed: true, completedAt: "2026-12-08" });
    pass("2026-12-10");
    expect(row(DOT2.paths.periodic)).toMatchObject({ passed: 1, status: "passed" });

    const done = getPath(hr(), DOT2.paths.newHire).progress.find((r) => r.status === "passed")!;
    expect(assignCourse(hr(), C.vh01, { employeeIds: [done.employeeId], dueDate: "2026-12-31" })).toMatchObject({ ok: true, data: { assigned: 1 } });
    expect(getPath(hr(), DOT2.paths.newHire).progress.find((r) => r.employeeId === done.employeeId)).toMatchObject({ passed: 3, status: "passed" });
  });
  it("học viên theo phạm vi: quản lý HN không thấy người chi nhánh HCM", () => {
    const branch = (id: string) => getDb().employees.find((e) => e.id === id)!.branchId;
    const rows = listLearners(mgr(), {});
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => branch(r.employeeId))).size).toBe(1);
    expect(listLearners(hr(), {}).length).toBeGreaterThan(rows.length);
    expect(listLearners(hr(), { courseId: C.pc01 })).toHaveLength(1);
    expect(learnerOptions(hr()).every((o) => getDb().employees.find((e) => e.id === o.value)!.status !== "terminated")).toBe(true);
  });
});
