import { formatTime } from "@/lib/domain/format";
import { computeSlotStatus, SLOT_STATUS_ORDER, summarizeStatuses, type StatusSummary } from "@/lib/domain/patrol";
import type { ID, ISODate, ISODateTime, Incident, PatrolPoint, PatrolSlot, PatrolSubmission, Site, SlotStatus } from "@/lib/domain/types";
import { ensureSlotsFor, type Db } from "@/lib/mock/store";
import { NotFoundError } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";

export interface BoardCell { slotId: ID; status: SlotStatus; opensAt: ISODateTime; dueAt: ISODateTime }
export interface BoardRow { point: PatrolPoint; cells: (BoardCell | null)[] }
export interface SiteBoard { site: Site; date: ISODate; columns: string[]; rows: BoardRow[]; summary: StatusSummary }
export interface BoardException { slotId: ID; siteId: ID; siteName: string; pointName: string; window: string; status: SlotStatus; dueAt: ISODateTime }
export interface PatrolBoard { date: ISODate; boards: SiteBoard[]; summary: StatusSummary; exceptions: BoardException[] }
export interface SlotDetail {
  slot: PatrolSlot; status: SlotStatus; site: Site; point: PatrolPoint; minPhotos: number;
  checklist: { content: string; required: boolean; result: "safe" | "unsafe" | null }[];
  submission: { capturedAt: ISODateTime; receivedAt: ISODateTime | null; employeeName: string; employeeCode: string; photos: string[]; note: string | null; nearDuplicate: boolean; driftMinutes: number | null } | null;
  incident: Incident | null;
}

export function submissionIndex(db: Db): Map<ID, PatrolSubmission> {
  const m = new Map<ID, PatrolSubmission>();
  for (const s of db.submissions) m.set(s.slotId, s);
  return m;
}

export function buildSiteBoard(db: Db, siteId: ID, date: ISODate, now: Date, subs: Map<ID, PatrolSubmission> = submissionIndex(db)): SiteBoard {
  ensureSlotsFor(date);
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) throw new NotFoundError("Không tìm thấy mục tiêu.");
  const slots = db.slots.filter((s) => s.siteId === siteId && s.slotDate === date).sort((a, b) => a.opensAt.localeCompare(b.opensAt));
  // Dựng ô theo từng slot, không theo nhãn giờ: nếu một điểm có hai ô cùng nhãn HH:mm (lịch trùng còn sót) thì
  // nhãn đó có nhiều cột, mỗi ô một cột – không bao giờ ẩn ô khỏi lưới/KPI/báo cáo
  const points = db.patrolPoints.filter((p) => p.siteId === siteId && p.active);
  const labels = [...new Set(slots.map((s) => formatTime(s.opensAt)))];
  const byPointLabel = new Map<string, PatrolSlot[]>();
  for (const s of slots) {
    const key = `${s.patrolPointId}|${formatTime(s.opensAt)}`;
    byPointLabel.set(key, [...(byPointLabel.get(key) ?? []), s]);
  }
  const columnKeys = labels.flatMap((label) => {
    const width = Math.max(1, ...points.map((p) => byPointLabel.get(`${p.id}|${label}`)?.length ?? 0));
    return Array.from({ length: width }, (_, i) => ({ label, i }));
  });
  const columns = columnKeys.map((c) => c.label);
  const rows: BoardRow[] = points.map((point) => ({
    point,
    cells: columnKeys.map(({ label, i }) => {
      const slot = byPointLabel.get(`${point.id}|${label}`)?.[i];
      return slot ? { slotId: slot.id, status: computeSlotStatus(slot, subs.get(slot.id), now), opensAt: slot.opensAt, dueAt: slot.dueAt } : null;
    }),
  }));
  return { site, date, columns, rows, summary: summarizeStatuses(rows.flatMap((r) => r.cells).filter((c): c is BoardCell => c !== null).map((c) => c.status)) };
}

const EXCEPTION_STATUSES: SlotStatus[] = ["missed", "unsafe", "late"];

export function boardExceptions(boards: SiteBoard[], limit = 20): BoardException[] {
  return boards
    .flatMap((b) => b.rows.flatMap((r) => r.cells.filter((c): c is BoardCell => c !== null && EXCEPTION_STATUSES.includes(c.status)).map((c) => ({
      slotId: c.slotId, siteId: b.site.id, siteName: b.site.name, pointName: r.point.name,
      window: `${formatTime(c.opensAt)}–${formatTime(c.dueAt)}`, status: c.status, dueAt: c.dueAt,
    }))))
    .sort((a, b) => SLOT_STATUS_ORDER.indexOf(a.status) - SLOT_STATUS_ORDER.indexOf(b.status) || b.dueAt.localeCompare(a.dueAt))
    .slice(0, limit);
}

export function projectOptions(ctx: Ctx): { value: ID; label: string }[] {
  const siteIds = new Set(sitesInScope(ctx.db, ctx.scope).map((s) => s.id));
  return ctx.db.projects.filter((p) => ctx.db.projectSites.some((ps) => ps.projectId === p.id && siteIds.has(ps.siteId))).map((p) => ({ value: p.id, label: p.name }));
}

export function patrolBoard(ctx: Ctx, filter: { date: ISODate; projectId?: ID; siteId?: ID }): PatrolBoard {
  requirePerm(ctx, "patrol.read");
  const { db } = ctx;
  let sites = filter.siteId ? [assertSiteInScope(ctx, filter.siteId)] : sitesInScope(db, ctx.scope);
  if (filter.projectId) sites = sites.filter((s) => db.projectSites.some((ps) => ps.projectId === filter.projectId && ps.siteId === s.id));
  const subs = submissionIndex(db);
  const boards = sites.map((s) => buildSiteBoard(db, s.id, filter.date, ctx.now, subs));
  return {
    date: filter.date, boards,
    summary: summarizeStatuses(boards.flatMap((b) => b.rows.flatMap((r) => r.cells)).filter((c): c is BoardCell => c !== null).map((c) => c.status)),
    exceptions: boardExceptions(boards),
  };
}

export function getSlotDetail(ctx: Ctx, slotId: ID): SlotDetail {
  requirePerm(ctx, "patrol.read");
  const { db } = ctx;
  const slot = db.slots.find((s) => s.id === slotId);
  if (!slot) throw new NotFoundError("Không tìm thấy ô tuần tra.");
  const site = assertSiteInScope(ctx, slot.siteId);
  const sub = db.submissions.find((s) => s.slotId === slotId);
  const schedule = db.schedules.find((s) => s.id === slot.scheduleId)!;
  const checklist = db.checklists.find((c) => c.id === schedule.checklistTemplateId)!;
  const emp = sub ? db.employees.find((e) => e.id === sub.employeeId) : undefined;
  return {
    slot, status: computeSlotStatus(slot, sub, ctx.now), site, point: db.patrolPoints.find((p) => p.id === slot.patrolPointId)!, minPhotos: schedule.minPhotos,
    checklist: checklist.items.map((it) => ({ content: it.content, required: it.required, result: sub?.answers.find((a) => a.itemId === it.id)?.result ?? null })),
    submission: sub ? {
      capturedAt: sub.capturedAtDevice, receivedAt: sub.receivedAtServer, employeeName: emp?.fullName ?? "", employeeCode: emp?.code ?? "",
      photos: sub.photoUrls, note: sub.note, nearDuplicate: sub.nearDuplicate,
      driftMinutes: sub.receivedAtServer ? Math.round((Date.parse(sub.receivedAtServer) - Date.parse(sub.capturedAtDevice)) / 60_000) : null,
    } : null,
    incident: sub ? db.incidents.find((i) => i.submissionId === sub.id) ?? null : null,
  };
}
