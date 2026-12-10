import { addDays, addMinutes, toIsoVn, vnDateTime, vnDayOfWeek } from "./time";
import type { ISODate, PatrolSchedule, PatrolSlot, PatrolSubmission, SlotStatus } from "./types";

export const SLOT_STATUS_ORDER: SlotStatus[] = ["missed", "unsafe", "late", "pending_sync", "on_time", "upcoming"];

export function generateSlots(schedule: PatrolSchedule, date: ISODate): PatrolSlot[] {
  if (!schedule.daysOfWeek.includes(vnDayOfWeek(date))) return [];
  if (date < schedule.effectiveFrom) return [];
  if (schedule.effectiveTo && date > schedule.effectiveTo) return [];
  const start = vnDateTime(date, schedule.windowStart);
  const overnight = schedule.windowEnd <= schedule.windowStart;
  const end = vnDateTime(overnight ? addDays(date, 1) : date, schedule.windowEnd);
  const slots: PatrolSlot[] = [];
  for (let k = 0; ; k++) {
    const opens = addMinutes(start, k * schedule.intervalMinutes);
    const due = addMinutes(start, (k + 1) * schedule.intervalMinutes);
    if (due.getTime() > end.getTime()) break;
    slots.push({
      id: `${schedule.id}:${date}:${k}`,
      scheduleId: schedule.id, patrolPointId: schedule.patrolPointId, siteId: schedule.siteId, projectId: schedule.projectId,
      slotDate: date, opensAt: toIsoVn(opens), dueAt: toIsoVn(due), graceUntil: toIsoVn(addMinutes(due, schedule.graceMinutes)),
    });
  }
  return slots;
}

export function classifyCapture(slot: PatrolSlot, capturedAt: Date): "too_early" | "on_time" | "late" | "too_late" {
  const t = capturedAt.getTime();
  if (t < Date.parse(slot.opensAt)) return "too_early";
  if (t <= Date.parse(slot.dueAt)) return "on_time";
  if (t <= Date.parse(slot.graceUntil)) return "late";
  return "too_late";
}

export function computeSlotStatus(slot: PatrolSlot, submission: PatrolSubmission | undefined, now: Date): SlotStatus {
  if (submission) {
    if (submission.receivedAtServer === null) return "pending_sync";
    if (submission.overallResult === "unsafe") return "unsafe";
    const c = classifyCapture(slot, new Date(submission.capturedAtDevice));
    if (c === "on_time") return "on_time";
    if (c === "late") return "late";
    return "missed";
  }
  return now.getTime() > Date.parse(slot.graceUntil) ? "missed" : "upcoming";
}

export interface StatusSummary {
  total: number; on_time: number; late: number; missed: number; unsafe: number; upcoming: number; pending_sync: number;
  compliancePct: number | null;
}

export function summarizeStatuses(statuses: SlotStatus[]): StatusSummary {
  const s: StatusSummary = { total: statuses.length, on_time: 0, late: 0, missed: 0, unsafe: 0, upcoming: 0, pending_sync: 0, compliancePct: null };
  for (const st of statuses) s[st] += 1;
  const due = s.on_time + s.late + s.missed + s.unsafe;
  s.compliancePct = due === 0 ? null : Math.round((s.on_time / due) * 1000) / 10;
  return s;
}
