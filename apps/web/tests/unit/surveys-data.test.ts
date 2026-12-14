import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  createSchedule, getPublicSurvey, getResponse, listInvitations, listSchedules, listTemplates, resendInvitation, revokeInvitation, runSurveySchedules, saveTemplate, setScheduleActive, submitPublicSurvey, surveySummary,
} from "@/lib/data/surveys";
import type { PublicSurveyInput } from "@/lib/domain/survey-schema";
import { DEMO_NOW, DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, getNow, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const admin = () => ctxFor(IDS.users.admin);
const mgr = () => ctxFor(IDS.users.managerHn);
const OPEN = DEMO_TOKENS.surveyOpen;
const A = { value: "pass", comment: "" };
const good = (over: PublicSurveyInput["answers"] = {}): PublicSurveyInput => ({
  answers: { "sq-1": A, "sq-2__s-01": A, "sq-2__s-02": A, "sq-3__s-01": A, "sq-3__s-02": A, "sq-4": { value: "5", comment: "" }, "sq-5": { value: "", comment: "" }, ...over }, generalComment: "Tốt",
});
const submit = (token: string, v: unknown) => submitPublicSurvey(getDb(), token, v, getNow());
const sched = { name: "Khảo sát Hòa Bình", templateId: DOT2.surveyTemplate, triggerType: "periodic", dayOfMonth: "10", scope: "customer", customerId: "c-02", projectId: "", responseDays: "14" };
const tokenOf = (id: string) => getDb().outbox.filter((m) => m.relatedId === id).at(-1)!.linkPath!.slice(3);

/** Quản lý chi nhánh TP.HCM; dữ liệu mẫu không có tài khoản này */
const hcm = () => {
  const scope = { type: "branch" as const, branchId: IDS.branches.hcm };
  return { ...admin(), user: { ...admin().user, role: "branch_manager" as const, scope }, scope };
};

describe("data/surveys", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chạy lịch nhiều lần không gửi trùng; tháng mới gửi kỳ mới cho mọi liên hệ nhận khảo sát", () => {
    expect(runSurveySchedules(getDb(), getNow())).toBe(0);
    setNow("2027-01-01T08:00:00+07:00");
    expect(runSurveySchedules(getDb(), getNow())).toBe(2); // cc-03 không nhận khảo sát
    expect(runSurveySchedules(getDb(), getNow())).toBe(0);
    expect(getDb().surveyInvitations.slice(-2).map((i) => [i.customerContactId, i.periodLabel, i.expiresAt])).toEqual([["cc-01", "2027-01", "2027-01-31T08:00:00+07:00"], ["cc-02", "2027-01", "2027-01-31T08:00:00+07:00"]]);
  });
  it("tạo lịch đúng ngày gửi → có lời mời, thư đi và link chỉ lưu hash", () => {
    expect(() => createSchedule(mgr(), sched)).toThrow(ForbiddenError);
    expect(createSchedule(admin(), { ...sched, customerId: "" })).toMatchObject({ ok: false, fieldErrors: { customerId: "Chọn khách hàng" } });
    expect(createSchedule(admin(), sched)).toMatchObject({ ok: true, data: { sent: 1 } });
    const inv = getDb().surveyInvitations.at(-1)!;
    const token = tokenOf(inv.id);
    expect(JSON.stringify(getDb().accessLinks)).not.toContain(token);
    expect(getPublicSurvey(getDb(), token, getNow())).toMatchObject({ state: "open", sites: [{ id: "s-03" }, { id: "s-04" }] });
    expect(listSchedules(admin()).find((s) => s.name === sched.name)).toMatchObject({ scopeLabel: "Hòa Bình Mart (demo)", recipients: 1 });
    const id = listSchedules(admin()).find((s) => s.name === sched.name)!.id;
    expect(setScheduleActive(admin(), id, false).ok).toBe(true);
    setNow("2027-01-10T09:00:00+07:00");
    runSurveySchedules(getDb(), getNow());
    expect(getDb().surveyInvitations.some((i) => i.scheduleId === id && i.periodLabel === "2027-01")).toBe(false);
  });
  it("dự án kết thúc → gửi một lần kỳ END cho các mục tiêu vừa đóng", () => {
    const db = getDb();
    Object.assign(db.projects[0]!, { status: "ended", endDate: "2026-12-10" });
    for (const s of db.projectSites) if (s.projectId === IDS.projects.p1) s.toDate = "2026-12-10";
    setNow("2026-12-12T09:00:00+07:00");
    expect(runSurveySchedules(db, getNow())).toBe(1);
    expect(getPublicSurvey(db, tokenOf(db.surveyInvitations.at(-1)!.id), getNow())).toMatchObject({ state: "open", period: "Kết thúc dự án", sites: [{ id: "s-01" }, { id: "s-02" }] });
  });
  it("KH trả lời đạt hết: không sinh việc, kết quả Đạt; không trả lời lần hai, không lộ câu trả lời", () => {
    const n = getDb().actionItems.length;
    expect(submit(OPEN, { answers: {}, generalComment: "" })).toMatchObject({ ok: false, fieldErrors: { "answers.sq-1.value": "Chọn câu trả lời" } });
    expect(submit(OPEN, good())).toEqual({ ok: true, data: { pass: true } });
    expect(getDb().actionItems).toHaveLength(n);
    expect(submit(OPEN, good())).toEqual({ ok: false, error: "Khảo sát này đã được trả lời." });
    const again = getPublicSurvey(getDb(), OPEN, getNow());
    expect(again).toMatchObject({ state: "answered" });
    expect(JSON.stringify(again)).not.toContain("Tốt");
  });
  it("mỗi câu không đạt sinh một việc đúng mục tiêu, đúng người phụ trách, hạn 7 ngày", () => {
    expect(submit(OPEN, good({ "sq-1": { value: "fail", comment: "Chưa đạt yêu cầu chung" }, "sq-3__s-02": { value: "fail", comment: "Bảo vệ không chào khách" } }))).toEqual({ ok: true, data: { pass: false } });
    const r = getDb().surveyResponses.at(-1)!;
    const items = listActionItems(admin(), { surveyResponseId: r.id });
    expect(items.map((i) => [i.siteId, i.title, i.assigneeUserId, i.dueDate]).sort()).toEqual([
      ["s-01", "Khắc phục (toàn dự án): Dịch vụ bảo vệ trong kỳ đạt yêu cầu", IDS.users.commanderS1, "2026-12-17"],
      ["s-02", "Khắc phục: Thái độ, tác phong của nhân viên bảo vệ", IDS.users.managerHn, "2026-12-17"],
    ]);
    const d = getResponse(mgr(), r.id);
    expect(d).toMatchObject({ pass: false, contactName: "Trần Minh Khôi", generalComment: "Tốt", items: [{}, {}] });
    expect(d.answers.filter((a) => a.pass === false).map((a) => a.siteName)).toEqual([null, "An Phú Riverside (demo)"]);
  });
  it("link sai, hết hạn, thu hồi đều trả null như nhau", () => {
    expect(getPublicSurvey(getDb(), "khong-dung", getNow())).toBeNull();
    expect(getPublicSurvey(getDb(), DEMO_TOKENS.s1Yesterday, getNow())).toBeNull(); // token báo cáo ngày
    expect(revokeInvitation(admin(), "si-3").ok).toBe(true);
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toBeNull();
    expect(submit(OPEN, good())).toMatchObject({ ok: false });
    resetDb({ now: DEMO_NOW });
    setNow("2026-12-31T08:00:00+07:00");
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toBeNull();
  });
  it("gửi lại: link cũ hết tác dụng, link mới dùng được; đã trả lời thì không gửi lại", () => {
    expect(resendInvitation(admin(), "si-3").ok).toBe(true);
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toBeNull();
    expect(getPublicSurvey(getDb(), tokenOf("si-3"), getNow())).toMatchObject({ state: "open" });
    expect(resendInvitation(admin(), "si-1")).toEqual({ ok: false, error: "Khách hàng đã trả lời, không gửi lại." });
    expect(() => resendInvitation(mgr(), "si-3")).toThrow(ForbiddenError);
  });
  it("tổng hợp theo kỳ; quản lý chỉ thấy dự án mình và không thấy thư đi", () => {
    expect(surveySummary(admin(), { period: "2026-11" })).toMatchObject({ sent: 2, answered: 2, passed: 1, failed: 1, periods: ["2026-12", "2026-11"] });
    expect(surveySummary(mgr(), { period: "2026-12" }).rows).toHaveLength(2);
    // R6: kết quả theo từng mục tiêu; quản lý HN không thấy mục tiêu ở TP.HCM của cùng dự án
    const s2 = surveySummary(admin(), { period: "2026-11" }).sites.find((s) => s.siteId === IDS.sites.s2);
    expect(s2).toMatchObject({ passed: 1, failed: 1, openItems: 1 });
    expect(surveySummary(mgr(), { period: "2026-12" }).sites.map((s) => s.siteId)).toEqual([IDS.sites.s3]);
    expect(listInvitations(admin(), {}).find((i) => i.id === "si-3")!.message?.linkPath).toBe(`/s/${OPEN}`);
    expect(listInvitations(mgr(), {}).every((i) => i.message === null)).toBe(true);
    expect(() => getResponse(ctxFor(IDS.users.hr), "sr-1")).toThrow(ForbiddenError);
    expect(() => getResponse(admin(), "sr-la")).toThrow(NotFoundError);
  });
  it("mục tiêu ở chi nhánh khác với dự án: chi nhánh của mục tiêu thấy kết quả và mở được phản hồi, chỉ thấy câu của mình (R6)", () => {
    // S04 ở TP.HCM, thuộc dự án của chi nhánh Hà Nội
    const s = surveySummary(hcm(), { period: "2026-12" });
    expect(s.period).toBe("2026-12");
    expect(s.sites).toMatchObject([{ siteId: IDS.sites.s4, passed: 2, failed: 0, responses: [{ id: "sr-4", contactName: "Lê Thu Hà" }] }]);
    const d = getResponse(hcm(), "sr-4");
    const site = getDb().sites.find((x) => x.id === IDS.sites.s4)!.name;
    expect(new Set(d.answers.map((a) => a.siteName))).toEqual(new Set([null, site]));
    expect(d).toMatchObject({ hiddenAnswers: 2, canOpenCustomer: false });
    // Quản lý HN cũng không thấy câu của S04
    expect(getResponse(mgr(), "sr-4").answers.some((a) => a.siteName === site)).toBe(false);
    expect(() => getResponse(hcm(), "sr-1")).toThrow(ForbiddenError); // dự án chỉ có mục tiêu ở Hà Nội
  });
  it("số liệu đầu trang của chi nhánh quản lý mục tiêu khớp bảng theo mục tiêu: cùng phản hồi và lời mời (R6)", () => {
    const of = (c: Parameters<typeof surveySummary>[0]) => { const { sent, answered, passed, failed, openItems } = surveySummary(c, { period: "2026-12" }); return { sent, answered, passed, failed, openItems }; };
    expect(surveySummary(hcm(), { period: "2026-12" }).sites).toHaveLength(1);
    expect(of(hcm())).toEqual({ sent: 1, answered: 1, passed: 1, failed: 0, openItems: 0 });
    expect(of({ ...admin(), scope: hcm().scope })).toEqual(of(hcm())); // quản trị chọn phạm vi TP.HCM
    // Mục tiêu ở Hà Nội không đạt: không tính cho TP.HCM; mục tiêu của mình không đạt thì tính
    const r = getDb().surveyResponses.find((x) => x.id === "sr-4")!;
    r.overallPass = false;
    r.answers.find((a) => a.siteId === IDS.sites.s3 && a.pass !== null)!.pass = false;
    expect(of(hcm())).toMatchObject({ passed: 1, failed: 0 });
    expect(getResponse(hcm(), "sr-4").pass).toBe(true);
    expect(of(mgr())).toMatchObject({ failed: 1 });
    r.answers.find((a) => a.siteId === IDS.sites.s4 && a.pass !== null)!.pass = false;
    expect(of(hcm())).toMatchObject({ passed: 0, failed: 1 });
    expect(getResponse(hcm(), "sr-4").pass).toBe(false);
    // Lời mời chưa trả lời có hỏi về mục tiêu của mình: đã gửi 1, trả lời 0
    const db = getDb();
    db.surveyResponses = db.surveyResponses.filter((x) => x.id !== "sr-4");
    const i = db.surveyInvitations.find((x) => x.id === "si-4")!;
    i.status = "sent";
    expect(of(hcm())).toMatchObject({ sent: 1, answered: 0 });
    i.status = "revoked";
    expect(of(hcm())).toMatchObject({ sent: 0, answered: 0 });
  });
  it("câu toàn dự án Không đạt giao việc cho mục tiêu ở chi nhánh khác: quản lý chi nhánh đó mở được phản hồi từ việc, không thấy câu của mục tiêu khác", () => {
    const db = getDb();
    const q = (content: string, perSite: boolean) => ({ questionType: "pass_fail", content, perSite, required: !perSite });
    const t = saveTemplate(admin(), DOT2.surveyTemplate, { name: "Mẫu toàn dự án", questions: [q("Dịch vụ đạt yêu cầu", false), q("Trực đúng giờ", true)] });
    if (!t.ok) throw new Error(t.error);
    const [common, perSite] = db.surveyTemplates.find((x) => x.id === t.data.id)!.questions;
    expect(createSchedule(admin(), { ...sched, templateId: t.data.id }).ok).toBe(true);
    const token = tokenOf(db.surveyInvitations.at(-1)!.id);
    // S04 (TP.HCM) đứng đầu danh sách mục tiêu nên nhận việc của câu toàn dự án
    db.sites.find((s) => s.id === IDS.sites.s4)!.code = "S00";
    expect(submit(token, { answers: { [common!.id]: { value: "fail", comment: "Thiếu người nhiều ngày" }, [`${perSite!.id}__${IDS.sites.s3}`]: { value: "fail", comment: "Bỏ chốt buổi trưa" } }, generalComment: "" }).ok).toBe(true);
    const task = listActionItems(hcm(), { sourceType: "survey" }).find((x) => x.title.includes("(toàn dự án)"))!;
    expect(task.siteId).toBe(IDS.sites.s4);
    const id = task.sourceHref!.split("/").at(-1)!;
    const d = getResponse(hcm(), id);
    expect(d.answers.map((a) => [a.question, a.siteName])).toEqual([["Dịch vụ đạt yêu cầu", null]]);
    expect(d).toMatchObject({ pass: false, hiddenAnswers: 1, items: [{ id: task.id }] });
    expect(JSON.stringify(d)).not.toContain("Bỏ chốt buổi trưa");
  });
  it("sửa mẫu đã gửi tạo phiên bản mới và lịch chuyển sang bản mới (Q28)", () => {
    const questions = [{ questionType: "pass_fail", content: "Dịch vụ đạt yêu cầu", perSite: false, required: true }];
    const r = saveTemplate(admin(), DOT2.surveyTemplate, { name: "Mẫu gọn", questions });
    if (!r.ok) throw new Error(r.error);
    expect(r.data.version).toBe(2);
    expect(getDb().surveySchedules.every((s) => s.templateId === r.data.id)).toBe(true);
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toMatchObject({ questions: { length: 5 } }); // lời mời cũ giữ mẫu cũ
    expect(saveTemplate(admin(), r.data.id, { name: "Mẫu gọn 2", questions })).toMatchObject({ ok: true, data: { id: r.data.id, version: 2 } });
    expect(saveTemplate(admin(), null, { name: "Mẫu riêng", questions })).toMatchObject({ ok: true, data: { version: 1 } });
    expect(listTemplates(admin()).filter((t) => t.active)).toHaveLength(2);
    expect(saveTemplate(admin(), null, { name: "Mẫu lỗi", questions: [{ ...questions[0], questionType: "text" }] })).toMatchObject({ ok: false });
  });
});
