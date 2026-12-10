import { computeSlotStatus } from "@/lib/domain/patrol";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { ID, ISODateTime, SlotStatus } from "@/lib/domain/types";
import { ensureSlotsFor } from "@/lib/mock/store";
import { ForbiddenError } from "./errors";
import { requirePerm } from "./guards";
import { submissionIndex } from "./patrol";
import type { Ctx } from "./types";

export type GuardSlotState = "open" | "upcoming" | "done" | "missed";
export interface GuardSlot {
  slotId: ID; pointId: ID; pointCode: string; pointName: string; instruction: string;
  opensAt: ISODateTime; dueAt: ISODateTime; graceUntil: ISODateTime; minPhotos: number;
  state: GuardSlotState; status: SlotStatus;
  checklist: { id: ID; content: string; required: boolean }[];
}
export interface GuardToday { siteName: string; userName: string; roleLabel: string; open: GuardSlot[]; next: GuardSlot | null; done: number; missed: number }

const WINDOW_MS = 12 * 3_600_000;

export function guardSiteId(ctx: Ctx): ID {
  requirePerm(ctx, "patrol.submit");
  const scope = ctx.user.scope;
  if (scope.type !== "site" || !scope.siteId || !ctx.user.employeeId) throw new ForbiddenError("Tài khoản chưa được gán mục tiêu.");
  return scope.siteId;
}

export function guardSlots(ctx: Ctx): GuardSlot[] {
  const siteId = guardSiteId(ctx);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  for (const d of [addDays(today, -1), today, addDays(today, 1)]) ensureSlotsFor(d);
  const subs = submissionIndex(db);
  const t = ctx.now.getTime();
  return db.slots
    .filter((s) => s.siteId === siteId && Date.parse(s.dueAt) > t - WINDOW_MS && Date.parse(s.opensAt) < t + WINDOW_MS)
    .map((slot) => {
      const point = db.patrolPoints.find((p) => p.id === slot.patrolPointId)!;
      const schedule = db.schedules.find((s) => s.id === slot.scheduleId)!;
      const checklist = db.checklists.find((c) => c.id === schedule.checklistTemplateId)!;
      const sub = subs.get(slot.id);
      const state: GuardSlotState = sub ? "done" : t < Date.parse(slot.opensAt) ? "upcoming" : t <= Date.parse(slot.graceUntil) ? "open" : "missed";
      return {
        slotId: slot.id, pointId: point.id, pointCode: point.code, pointName: point.name, instruction: point.instruction,
        opensAt: slot.opensAt, dueAt: slot.dueAt, graceUntil: slot.graceUntil, minPhotos: schedule.minPhotos,
        state, status: computeSlotStatus(slot, sub, ctx.now),
        checklist: checklist.items.map((it) => ({ id: it.id, content: it.content, required: it.required })),
      };
    })
    .sort((a, b) => a.opensAt.localeCompare(b.opensAt) || a.pointCode.localeCompare(b.pointCode));
}

export function guardToday(ctx: Ctx): GuardToday {
  const slots = guardSlots(ctx);
  const siteId = guardSiteId(ctx);
  return {
    siteName: ctx.db.sites.find((s) => s.id === siteId)!.name,
    userName: ctx.user.displayName,
    roleLabel: ROLE_LABEL[ctx.user.role],
    open: slots.filter((s) => s.state === "open").sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.pointCode.localeCompare(b.pointCode)),
    next: slots.find((s) => s.state === "upcoming") ?? null,
    done: slots.filter((s) => s.state === "done").length,
    missed: slots.filter((s) => s.state === "missed").length,
  };
}
