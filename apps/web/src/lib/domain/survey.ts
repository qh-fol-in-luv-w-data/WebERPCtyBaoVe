import { monthKey, toVnDate } from "./time";
import type { Project, SurveyAnswer, SurveyInvitation, SurveyQuestionType, SurveySchedule, SurveyTrigger } from "./types";

export const SURVEY_END_PERIOD = "END";
export const SURVEY_SEND_HOUR = "08:00";
export const TRIGGER_LABEL: Record<SurveyTrigger, string> = { periodic: "Hằng tháng", project_end: "Khi kết thúc dự án" };
export const SURVEY_QUESTION_LABEL: Record<SurveyQuestionType, string> = { pass_fail: "Đạt / Không đạt", rating: "Mức 1–5", text: "Đoạn chữ" };

export function periodLabel(period: string): string {
  return period === SURVEY_END_PERIOD ? "Kết thúc dự án" : `Tháng ${period.slice(5)}/${period.slice(0, 4)}`;
}

export function scheduleMatches(s: Pick<SurveySchedule, "scope" | "customerId" | "projectId">, p: Pick<Project, "id" | "customerId">): boolean {
  return s.scope === "all" || (s.scope === "customer" ? s.customerId === p.customerId : s.projectId === p.id);
}

/** Kỳ tới hạn gửi của một dự án tại `now`, null = chưa tới. Không gửi bù kỳ trước (Q16). */
export function dueSurveyPeriod(s: SurveySchedule, p: Project, now: Date): string | null {
  if (!s.active || !scheduleMatches(s, p)) return null;
  const today = toVnDate(now);
  const createdOn = toVnDate(new Date(s.createdAt));
  // Dự án bị kết thúc trước ngày bắt đầu thì khách chưa dùng dịch vụ, không hỏi đánh giá
  if (s.triggerType === "project_end") return p.status === "ended" && p.endDate !== null && p.endDate >= createdOn && p.startDate <= p.endDate ? SURVEY_END_PERIOD : null;
  if (p.status === "ended" || p.startDate > today || s.dayOfMonth === null) return null;
  const period = monthKey(today);
  const sendOn = `${period}-${String(s.dayOfMonth).padStart(2, "0")}`;
  return sendOn >= createdOn && now.getTime() >= Date.parse(`${sendOn}T${SURVEY_SEND_HOUR}:00+07:00`) ? period : null;
}

export function overallPass(answers: Pick<SurveyAnswer, "pass">[]): boolean {
  return answers.every((a) => a.pass !== false);
}

export function invitationState(i: Pick<SurveyInvitation, "status" | "expiresAt">, now: Date): SurveyInvitation["status"] | "expired" {
  return i.status === "sent" && Date.parse(i.expiresAt) <= now.getTime() ? "expired" : i.status;
}
