import { describe, expect, it } from "vitest";
import { dueSurveyPeriod, invitationState, overallPass, periodLabel, scheduleMatches, SURVEY_END_PERIOD } from "@/lib/domain/survey";
import { publicSurveySchema } from "@/lib/domain/survey-schema";
import type { Project, SurveyQuestion, SurveySchedule } from "@/lib/domain/types";

const schedule = (over: Partial<SurveySchedule> = {}): SurveySchedule => ({ id: "s", name: "L", templateId: "t", triggerType: "periodic", dayOfMonth: 5, scope: "all", customerId: null, projectId: null, responseDays: 14, active: true, createdAt: "2026-11-20T09:00:00+07:00", createdBy: null, ...over });
const project = (over: Partial<Project> = {}): Project => ({ id: "p1", code: "DA01", customerId: "c1", branchId: "b", name: "P", serviceType: "", startDate: "2026-01-01", endDate: null, status: "active", ...over });
const at = (iso: string) => new Date(iso);

describe("kỳ gửi khảo sát (Q16)", () => {
  it("định kỳ: từ 08:00 ngày gửi của tháng hiện tại", () => {
    expect(dueSurveyPeriod(schedule(), project(), at("2026-12-05T07:59:00+07:00"))).toBeNull();
    expect(dueSurveyPeriod(schedule(), project(), at("2026-12-05T08:00:00+07:00"))).toBe("2026-12");
    expect(dueSurveyPeriod(schedule(), project(), at("2026-12-31T23:00:00+07:00"))).toBe("2026-12");
  });
  it("lịch tạo sau ngày gửi thì chờ tháng sau; tạo đúng ngày gửi thì gửi luôn", () => {
    const now = at("2026-12-10T21:30:00+07:00");
    const createdAt = "2026-12-10T21:00:00+07:00";
    expect(dueSurveyPeriod(schedule({ createdAt }), project(), now)).toBeNull();
    expect(dueSurveyPeriod(schedule({ createdAt, dayOfMonth: 10 }), project(), now)).toBe("2026-12");
  });
  it("định kỳ chỉ gửi dự án đang chạy; lịch tắt thì không gửi", () => {
    const now = at("2026-12-06T09:00:00+07:00");
    expect(dueSurveyPeriod(schedule(), project({ status: "ended", endDate: "2026-12-05" }), now)).toBeNull();
    expect(dueSurveyPeriod(schedule(), project({ status: "planned", startDate: "2027-01-01" }), now)).toBeNull();
    expect(dueSurveyPeriod(schedule({ active: false }), project(), now)).toBeNull();
  });
  it("kết thúc dự án: chỉ dự án đã kết thúc sau khi có lịch", () => {
    const s = schedule({ triggerType: "project_end", dayOfMonth: null });
    const now = at("2026-12-10T21:30:00+07:00");
    expect(dueSurveyPeriod(s, project(), now)).toBeNull();
    expect(dueSurveyPeriod(s, project({ status: "ended", endDate: "2026-12-10" }), now)).toBe(SURVEY_END_PERIOD);
    expect(dueSurveyPeriod(s, project({ status: "ended", endDate: "2026-11-01" }), now)).toBeNull();
    expect(dueSurveyPeriod(s, project({ status: "ended", startDate: "2027-01-01", endDate: "2026-12-10" }), now)).toBeNull(); // chưa chạy ngày nào
    expect(dueSurveyPeriod(s, project({ status: "ended", startDate: "2026-12-10", endDate: "2026-12-10" }), now)).toBe(SURVEY_END_PERIOD);
  });
  it("phạm vi lịch và nhãn kỳ", () => {
    expect(scheduleMatches(schedule(), project())).toBe(true);
    expect(scheduleMatches(schedule({ scope: "customer", customerId: "c2" }), project())).toBe(false);
    expect(scheduleMatches(schedule({ scope: "project", projectId: "p1" }), project())).toBe(true);
    expect([periodLabel("2026-12"), periodLabel(SURVEY_END_PERIOD)]).toEqual(["Tháng 12/2026", "Kết thúc dự án"]);
  });
});

describe("kết quả và trạng thái", () => {
  it("không đạt khi có bất kỳ câu nào không đạt; câu điểm không ảnh hưởng", () => {
    expect(overallPass([{ pass: true }, { pass: null }])).toBe(true);
    expect(overallPass([{ pass: true }, { pass: false }])).toBe(false);
  });
  it("trạng thái lời mời: hết hạn tính theo giờ, đã trả lời thì không thành hết hạn", () => {
    const inv = { status: "sent" as const, expiresAt: "2026-12-10T21:30:00+07:00" };
    expect(invitationState(inv, at("2026-12-10T21:29:59+07:00"))).toBe("sent");
    expect(invitationState(inv, at("2026-12-10T21:30:00+07:00"))).toBe("expired");
    expect(invitationState({ ...inv, status: "answered" }, at("2027-01-01T00:00:00+07:00"))).toBe("answered");
  });
});

it("schema KH trả lời: câu theo mục tiêu hỏi từng mục tiêu, Không đạt phải nêu vấn đề", () => {
  const qs: SurveyQuestion[] = [{ id: "a", seq: 1, questionType: "pass_fail", content: "", perSite: true, required: true }, { id: "b", seq: 2, questionType: "rating", content: "", perSite: false, required: false }];
  const schema = publicSurveySchema(qs, ["s1", "s2"]);
  const paths = (answers: Record<string, { value: string; comment: string }>) => schema.safeParse({ answers, generalComment: "" }).error?.issues.map((i) => i.path.join(".")) ?? [];
  expect(paths({})).toEqual(["answers.a__s1.value", "answers.a__s2.value"]);
  expect(paths({ a__s1: { value: "pass", comment: "" }, a__s2: { value: "fail", comment: "" } })).toEqual(["answers.a__s2.comment"]);
  expect(paths({ a__s1: { value: "pass", comment: "" }, a__s2: { value: "pass", comment: "" }, b: { value: "9", comment: "" } })).toEqual(["answers.b.value"]);
});
