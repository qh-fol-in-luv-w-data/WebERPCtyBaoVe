import { beforeEach, describe, expect, it } from "vitest";
import { acknowledgeReminder, ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
import { NotFoundError } from "@/lib/data/errors";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Nhắc hạn hợp đồng (H7)", () => {
  it("lần đầu tạo 1 nhắc HĐ dịch vụ cho quản lý chi nhánh và 1 nhắc HĐ lao động cho nhân sự, mỗi nhắc một thư; lần hai không tạo thêm", () => {
    const db = getDb();
    expect(ensureContractReminders(ctxFor(U.admin))).toBe(2);
    expect(db.contractReminders.map((r) => [r.contractType, r.recipientUserId]).sort()).toEqual([["labor", U.hr], ["service", U.managerHn]]);
    const mails = db.outbox.filter((m) => m.kind === "contract_reminder");
    expect(mails).toHaveLength(2);
    expect(mails.map((m) => m.id).sort()).toEqual(db.contractReminders.map((r) => r.outboxId).sort());
    expect(ensureContractReminders(ctxFor(U.managerHn))).toBe(0);
    expect(db.outbox.filter((m) => m.kind === "contract_reminder")).toHaveLength(2);
  });

  it("người nhận thấy nhắc và bấm Đã xử lý; người khác không tắt được", () => {
    ensureContractReminders(ctxFor(U.admin));
    const mine = myReminders(ctxFor(U.hr));
    expect(mine).toHaveLength(1);
    expect(mine[0]!.href).toMatch(/^\/hop-dong\/lao-dong\//);
    expect(() => acknowledgeReminder(ctxFor(U.managerHn), mine[0]!.id)).toThrow(NotFoundError);
    expect(acknowledgeReminder(ctxFor(U.hr), mine[0]!.id).ok).toBe(true);
    expect(myReminders(ctxFor(U.hr))).toEqual([]);
    expect(ensureContractReminders(ctxFor(U.admin))).toBe(0);
  });
});
