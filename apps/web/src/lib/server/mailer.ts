import nodemailer from "nodemailer";
import type { Db } from "@/lib/mock/store";
import { markOutboxSentPg } from "./pg-store";

const g = globalThis as unknown as { __weberpSentOutbox?: Set<string> };

function sentSet(): Set<string> {
  if (!g.__weberpSentOutbox) g.__weberpSentOutbox = new Set();
  return g.__weberpSentOutbox;
}

export function smtpEnabled(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim());
}

export async function flushOutboxEmails(db: Db): Promise<{ attempted: number; sent: number; failed: number }> {
  if (!smtpEnabled()) return { attempted: 0, sent: 0, failed: 0 };

  const host = process.env.SMTP_HOST!.trim();
  const port = Number(process.env.SMTP_PORT ?? "587");
  const secure = process.env.SMTP_SECURE === "1" || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM?.trim() || user || "noreply@weberp.local";

  const sent = sentSet();
  const pending = db.outbox.filter((m) => !sent.has(m.id));
  if (pending.length === 0) return { attempted: 0, sent: 0, failed: 0 };

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    ...(user ? { auth: { user, pass } } : {}),
  });

  let okCount = 0;
  let failCount = 0;
  const newlySentIds: string[] = [];

  for (const msg of pending) {
    try {
      const baseUrl = process.env.DOMAIN?.trim() ? `https://${process.env.DOMAIN.trim()}` : "";
      const linkLine = msg.linkPath ? `\nLiên kết: ${baseUrl}${msg.linkPath}` : "";
      await transporter.sendMail({
        from,
        to: msg.toName ? `${msg.toName} <${msg.toAddress}>` : msg.toAddress,
        subject: msg.subject,
        text: `${msg.body}${linkLine}`,
      });
      sent.add(msg.id);
      newlySentIds.push(msg.id);
      okCount++;
    } catch {
      failCount++;
    }
  }

  await markOutboxSentPg(newlySentIds);
  return { attempted: pending.length, sent: okCount, failed: failCount };
}
