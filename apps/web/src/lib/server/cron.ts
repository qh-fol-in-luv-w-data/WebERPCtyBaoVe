import { ensureContractReminders } from "@/lib/data/contract-reminders";
import { toVnDate } from "@/lib/domain/time";
import type { Ctx } from "@/lib/data/types";
import { ensureSlotsFor, type Db } from "@/lib/mock/store";
import { flushOutboxEmails } from "./mailer";
import { persistDb, recordCronRun } from "./pg-store";

export interface CronRunResult {
  date: string;
  slotsTotal: number;
  remindersCreated: number;
  emailsAttempted: number;
  emailsSent: number;
  emailsFailed: number;
}

export async function runScheduledJobs(db: Db, now: Date = new Date()): Promise<CronRunResult> {
  const date = toVnDate(now);
  ensureSlotsFor(date, db);

  let remindersCreated = 0;
  const adminUser = db.users.find((u) => u.role === "admin" && u.status === "active");
  if (adminUser) {
    const sysCtx: Ctx = { db, user: adminUser, scope: { type: "company" }, now };
    try {
      remindersCreated = ensureContractReminders(sysCtx);
    } catch {
      remindersCreated = 0;
    }
  }

  const emailRes = await flushOutboxEmails(db);
  await persistDb(db);

  const summary = `Ngày ${date}: ${db.slots.length} ô tuần tra, ${remindersCreated} nhắc HĐ mới, ${emailRes.sent}/${emailRes.attempted} email đã gửi`;
  await recordCronRun("scheduled_tick", emailRes.failed > 0 ? "partial" : "ok", summary).catch(() => undefined);

  return {
    date,
    slotsTotal: db.slots.length,
    remindersCreated,
    emailsAttempted: emailRes.attempted,
    emailsSent: emailRes.sent,
    emailsFailed: emailRes.failed,
  };
}
