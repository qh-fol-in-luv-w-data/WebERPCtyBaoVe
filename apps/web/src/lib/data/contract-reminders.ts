import { LABOR_NOTICE_DAYS, reminderDate } from "@/lib/domain/contract";
import { formatDate } from "@/lib/domain/format";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AppUser, ContractReminder, ID, ISODate } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { contractHref, laborPhase, servicePhase, type ContractType } from "./contracts";
import { NotFoundError, type ActionResult } from "./errors";
import { sendOutbox } from "./outbox";
import { customerTarget, employeeTarget } from "./scope";
import type { Ctx } from "./types";

export interface MyReminder { id: ID; contractType: ContractType; contractNo: string; partyName: string; effectiveTo: ISODate | null; remindOn: ISODate; href: string }

const activeUser = (db: Db, pred: (u: AppUser) => boolean) => db.users.find((u) => u.status === "active" && pred(u));

/** Người nhận nhắc: HĐ dịch vụ → quản lý chi nhánh của khách hàng; HĐ lao động → tài khoản Nhân sự. Không có thì quản trị */
function recipientFor(db: Db, type: ContractType, branchId: ID | null): AppUser | undefined {
  const u = type === "service"
    ? activeUser(db, (x) => x.role === "branch_manager" && x.scope.type === "branch" && x.scope.branchId === branchId)
    : activeUser(db, (x) => x.role === "hr");
  return u ?? activeUser(db, (x) => x.role === "admin");
}

/**
 * H7: mọi HĐ đang hiệu lực có ngày nhắc ≤ hôm nay mà chưa có nhắc → tạo nhắc + một thư trong hộp thư đi.
 * Một nhắc cho mỗi (HĐ, ngày nhắc). Gọi khi mở trang Hợp đồng hoặc Tổng quan; gọi lại không tạo thêm.
 * Việc hệ thống: không kiểm quyền người mở trang, chỉ ghi nhắc theo người nhận cố định.
 */
export function ensureContractReminders(ctx: Ctx): number {
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const candidates: { type: ContractType; id: ID; contractNo: string; partyName: string; effectiveTo: ISODate; remindOn: ISODate; branchId: ID | null }[] = [];
  for (const c of db.serviceContracts) {
    const r = reminderDate(c.effectiveTo, c.noticeDays);
    if (!r || r > today || servicePhase(c, today) !== "expiring") continue;
    const k = db.customers.find((x) => x.id === c.customerId);
    candidates.push({ type: "service", id: c.id, contractNo: c.contractNo, partyName: k?.name ?? "", effectiveTo: c.effectiveTo!, remindOn: r, branchId: k?.branchId ?? null });
  }
  for (const c of db.laborContracts) {
    const r = reminderDate(c.effectiveTo, c.noticeDays || LABOR_NOTICE_DAYS);
    if (!r || r > today || laborPhase(c, today) !== "expiring") continue;
    const e = db.employees.find((x) => x.id === c.employeeId);
    candidates.push({ type: "labor", id: c.id, contractNo: c.contractNo, partyName: e ? `${e.code} · ${e.fullName}` : "", effectiveTo: c.effectiveTo!, remindOn: r, branchId: e?.branchId ?? null });
  }
  let created = 0;
  for (const c of candidates) {
    if (db.contractReminders.some((r) => r.contractType === c.type && r.contractId === c.id && r.remindOn === c.remindOn)) continue;
    const to = recipientFor(db, c.type, c.branchId);
    if (!to) continue;
    const href = contractHref({ type: c.type, id: c.id });
    const kind = c.type === "service" ? "dịch vụ" : "lao động";
    const msg = sendOutbox(db, {
      kind: "contract_reminder", toName: to.displayName, toAddress: `${to.username}@example.com`,
      subject: `Nhắc hạn hợp đồng ${kind} ${c.contractNo} – hết hạn ${formatDate(c.effectiveTo)}`,
      body: `Hợp đồng ${kind} ${c.contractNo} (${c.partyName}) hết hạn ngày ${formatDate(c.effectiveTo)}.\nXem hợp đồng và quyết định gia hạn hoặc chấm dứt trong hệ thống.`,
      linkPath: href, relatedType: c.type === "service" ? "service_contract" : "labor_contract", relatedId: c.id,
    }, ctx.now);
    const rem: ContractReminder = { id: nextId("cr"), contractType: c.type, contractId: c.id, remindOn: c.remindOn, recipientUserId: to.id, outboxId: msg.id, acknowledgedAt: null };
    db.contractReminders.push(rem);
    recordAudit(db, { userId: null, action: "contract.reminder.create", entityType: c.type === "service" ? "service_contract" : "labor_contract", entityId: c.id,
      summary: `Nhắc hạn HĐ ${c.contractNo} gửi ${to.displayName}`, before: null, after: { remindOn: c.remindOn, outboxId: msg.id } });
    created++;
  }
  return created;
}

/** Nhắc chưa xử lý của người đang đăng nhập (hiện ở trang Hợp đồng và Tổng quan). Luôn kiểm lại quyền và phạm vi hiện hành (H8, H-2). */
export function myReminders(ctx: Ctx): MyReminder[] {
  const { db } = ctx;
  const out: MyReminder[] = [];
  for (const r of db.contractReminders) {
    if (r.recipientUserId !== ctx.user.id || r.acknowledgedAt !== null) continue;
    if (r.contractType === "service") {
      if (!can(ctx.user, "contract.service.read")) continue;
      const s = db.serviceContracts.find((c) => c.id === r.contractId);
      if (!s || s.status === "terminated" || !inScope(ctx.user.scope, customerTarget(db, s.customerId))) continue;
      out.push({
        id: r.id, contractType: r.contractType, contractNo: s.contractNo, effectiveTo: s.effectiveTo, remindOn: r.remindOn,
        partyName: db.customers.find((k) => k.id === s.customerId)?.name ?? "", href: contractHref({ type: r.contractType, id: r.contractId }),
      });
    } else {
      if (!can(ctx.user, "contract.labor.read")) continue;
      const l = db.laborContracts.find((c) => c.id === r.contractId);
      if (!l || l.status === "terminated" || !inScope(ctx.user.scope, employeeTarget(db, l.employeeId))) continue;
      const e = db.employees.find((x) => x.id === l.employeeId);
      out.push({
        id: r.id, contractType: r.contractType, contractNo: l.contractNo, effectiveTo: l.effectiveTo, remindOn: r.remindOn,
        partyName: e ? `${e.code} · ${e.fullName}` : "", href: contractHref({ type: r.contractType, id: r.contractId }),
      });
    }
  }
  return out.sort((a, b) => (a.effectiveTo ?? "").localeCompare(b.effectiveTo ?? ""));
}

/** "Đã xử lý": chỉ người nhận tắt được nhắc của mình */
export function acknowledgeReminder(ctx: Ctx, id: ID): ActionResult {
  const r = ctx.db.contractReminders.find((x) => x.id === id && x.recipientUserId === ctx.user.id);
  if (!r) throw new NotFoundError("Không tìm thấy nhắc hạn.");
  if (r.acknowledgedAt) return { ok: true, data: undefined };
  r.acknowledgedAt = toIsoVn(ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contract.reminder.acknowledge", entityType: r.contractType === "service" ? "service_contract" : "labor_contract", entityId: r.contractId,
    summary: "Đánh dấu đã xử lý nhắc hạn", before: { acknowledgedAt: null }, after: { acknowledgedAt: r.acknowledgedAt } });
  return { ok: true, data: undefined };
}
