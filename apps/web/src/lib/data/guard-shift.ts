import { formatTime } from "@/lib/domain/format";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { AssignmentSource, AssignmentStatus, ID, ISODate, ISODateTime, SwapStatus } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { ForbiddenError, NotFoundError } from "./errors";
import { requirePerm } from "./guards";
import { listLeaveRequests, listSwapRequests, myShifts, SWAP_MIN_LEAD_H, type LeaveRow, type SwapRow } from "./shift-requests";
import type { Ctx } from "./types";

export interface GuardShiftCard {
  id: ID; date: ISODate; siteId: ID; siteName: string; label: string; plannedStart: ISODateTime; plannedEnd: ISODateTime;
  status: AssignmentStatus; source: AssignmentSource; swapStatus: SwapStatus | null; canSwap: boolean; swapHint: string | null;
}
export interface GuardWeekView {
  weekStart: ISODate; prevWeek: ISODate; nextWeek: ISODate; today: ISODate;
  days: { date: ISODate; shifts: GuardShiftCard[] }[];
  leaves: LeaveRow[]; incoming: SwapRow[]; outgoing: SwapRow[];
}

function me(ctx: Ctx): ID {
  requirePerm(ctx, "shift.self");
  if (!ctx.user.employeeId) throw new ForbiddenError();
  return ctx.user.employeeId;
}

const tplLabel = (db: Db, id: ID) => { const t = db.shiftTemplates.find((x) => x.id === id); return t ? `${t.code} ${t.startTime}–${t.endTime}` : ""; };

/** Lịch ca của chính mình theo tuần (chỉ lịch đã công bố), đơn của tôi và ca người khác nhường cho tôi */
export function guardWeek(ctx: Ctx, weekStart?: ISODate): GuardWeekView {
  const self = me(ctx);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const ws = weekStartOf(weekStart ?? today);
  const swaps = listSwapRequests(ctx, { status: "all" });
  const openSwap = (id: ID) => db.swapRequests.find((s) => s.fromAssignmentId === id && (s.status === "pending" || s.status === "accepted"));
  const cards = myShifts(ctx, ws).map((a): GuardShiftCard => {
    const lead = (Date.parse(a.plannedStart) - ctx.now.getTime()) / 3_600_000;
    const pending = openSwap(a.id);
    const swapHint = a.status !== "planned" ? null : pending ? "Đã gửi đơn nhường ca." : lead < SWAP_MIN_LEAD_H
      ? (lead > 0 ? `Còn dưới ${SWAP_MIN_LEAD_H} giờ tới giờ vào ca. Báo chỉ huy nếu không đi được.` : null) : null;
    return {
      id: a.id, date: a.shiftDate, siteId: a.siteId, siteName: db.sites.find((s) => s.id === a.siteId)?.name ?? "", label: tplLabel(db, a.shiftTemplateId),
      plannedStart: a.plannedStart, plannedEnd: a.plannedEnd, status: a.status, source: a.source, swapStatus: pending?.status ?? null,
      canSwap: a.status === "planned" && !pending && lead >= SWAP_MIN_LEAD_H, swapHint,
    };
  });
  return {
    weekStart: ws, prevWeek: addDays(ws, -7), nextWeek: addDays(ws, 7), today,
    days: Array.from({ length: 7 }, (_, i) => addDays(ws, i)).map((date) => ({ date, shifts: cards.filter((c) => c.date === date) })),
    leaves: listLeaveRequests(ctx, { status: "all", employeeId: self }).slice(0, 10),
    incoming: swaps.filter((s) => {
      if (s.toEmployeeId !== self || s.status !== "pending") return false;
      const raw = db.swapRequests.find((x) => x.id === s.id);
      const a = raw ? db.shiftAssignments.find((x) => x.id === raw.fromAssignmentId) : undefined;
      return Boolean(a && a.status === "planned" && Date.parse(a.plannedStart) > ctx.now.getTime());
    }),
    outgoing: swaps.filter((s) => s.requesterId === self).slice(0, 10),
  };
}

/** Ca muốn nhường và đồng nghiệp cùng mục tiêu còn làm việc (trừ chính mình) */
export function swapOptions(ctx: Ctx, assignmentId: ID): { shift: GuardShiftCard; colleagues: { value: ID; label: string }[] } {
  const self = me(ctx);
  const { db } = ctx;
  const a = db.shiftAssignments.find((x) => x.id === assignmentId && x.employeeId === self);
  const week = a ? guardWeek(ctx, a.shiftDate) : null;
  const shift = week?.days.flatMap((d) => d.shifts).find((s) => s.id === assignmentId);
  if (!a || !shift) throw new NotFoundError("Không tìm thấy ca.");
  const colleagues = db.assignments
    .filter((x) => x.siteId === a.siteId && x.endDate === null && x.employeeId !== self)
    .map((x) => db.employees.find((e) => e.id === x.employeeId)!)
    .filter((e, i, xs) => e && e.status === "active" && xs.findIndex((y) => y.id === e.id) === i)
    .sort((x, y) => x.fullName.localeCompare(y.fullName, "vi"))
    .map((e) => ({ value: e.id, label: `${e.fullName} (${e.code})` }));
  return { shift, colleagues };
}

/** "06:00 – 18:00" từ giờ kế hoạch */
export const shiftTimes = (c: Pick<GuardShiftCard, "plannedStart" | "plannedEnd">) => `${formatTime(c.plannedStart)} – ${formatTime(c.plannedEnd)}`;
